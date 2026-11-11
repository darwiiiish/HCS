import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Camera, Prisma } from '@prisma/client';
import { AppConfig } from '../core/app-config';
import { randomSecret, seal, sha256, unseal } from '../core/crypto';
import { MediaRelayService } from '../media/media-relay.service';
import { PrismaService } from '../core/prisma.service';
import { RealtimeService } from '../realtime/realtime.service';
import {
  CameraDto,
  cameraView,
  CreateCameraDto,
  HeartbeatDto,
  PIPELINE_QUIET_MS,
  SetZonesDto,
  toCameraDto,
  UpdateCameraDto,
  VisionCameraDto,
  VisionStatus,
} from './camera.dto';

const KEY_PREFIX = 'hcs_';
/** How often a camera's last-seen time is written; ingest may be busy. */
const SEEN_WRITE_INTERVAL_MS = 30_000;

/**
 * The stall cameras: where the relay pulls each feed from, and the key the
 * YOLO pipeline watching it posts with (shown once, stored as a hash).
 */
@Injectable()
export class CamerasService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeService,
    private readonly relay: MediaRelayService,
    private readonly config: AppConfig,
  ) {}

  async get(id: string): Promise<CameraDto> {
    return toCameraDto(await this.find(id));
  }

  async create(body: CreateCameraDto): Promise<CameraDto> {
    await this.assertStall(body.stallId);
    const camera = await this.prisma.camera.create({
      data: {
        stallId: body.stallId,
        name: body.name.trim(),
        streamUrl: body.streamUrl?.trim() || null,
      },
      select: cameraView,
    });
    await this.relay.sync(camera.id);
    await this.announce([camera.stallId]);
    return toCameraDto(camera);
  }

  async update(id: string, body: UpdateCameraDto): Promise<CameraDto> {
    const before = await this.find(id);
    if (body.stallId) await this.assertStall(body.stallId);
    const camera = await this.prisma.camera.update({
      where: { id },
      data: {
        stallId: body.stallId,
        name: body.name?.trim(),
        streamUrl: body.streamUrl === null ? null : body.streamUrl?.trim(),
      },
      select: cameraView,
    });
    if (before.streamUrl !== camera.streamUrl) await this.relay.sync(id);
    await this.announce([before.stallId, camera.stallId]);
    return toCameraDto(camera);
  }

  async remove(id: string): Promise<void> {
    const camera = await this.find(id);
    await this.prisma.camera.delete({ where: { id } });
    await this.relay.sync(id);
    await this.announce([camera.stallId]);
  }

  /**
   * Gives the camera a new YOLO key, replacing any old one, and returns it:
   * the only time it can be read.
   */
  async issueKey(id: string): Promise<CameraDto & { apiKey: string }> {
    await this.find(id);
    const apiKey = KEY_PREFIX + randomSecret(32);
    const camera = await this.prisma.camera.update({
      where: { id },
      data: {
        keyPrefix: apiKey.slice(0, KEY_PREFIX.length + 6),
        keyHash: sha256(apiKey),
        keySealed: seal(apiKey, this.keySecret),
        lastSeenAt: null,
        visionStatus: Prisma.DbNull,
      },
      select: cameraView,
    });
    this.realtime.adminChanged('cameras');
    return { ...toCameraDto(camera), apiKey };
  }

  async revokeKey(id: string): Promise<CameraDto> {
    await this.find(id);
    const camera = await this.prisma.camera.update({
      where: { id },
      data: {
        keyPrefix: null,
        keyHash: null,
        keySealed: null,
        lastSeenAt: null,
        visionStatus: Prisma.DbNull,
      },
      select: cameraView,
    });
    this.realtime.adminChanged('cameras');
    return toCameraDto(camera);
  }

  /** Where the camera's feeder and waterer are; its pipeline reads them. */
  async setZones(id: string, body: SetZonesDto): Promise<CameraDto> {
    await this.find(id);
    const camera = await this.prisma.camera.update({
      where: { id },
      data: { zones: body.zones as unknown as Prisma.InputJsonArray },
      select: cameraView,
    });
    this.realtime.adminChanged('cameras');
    return toCameraDto(camera);
  }

  /**
   * Every camera with a YOLO key, and the key, for the vision pipeline to
   * watch: a camera given a key here is picked up within a minute, and one
   * whose key is replaced or revoked follows. Keys made before keys were
   * sealed cannot be read back, so those cameras are left out (a new key
   * brings them in).
   */
  async watched(): Promise<VisionCameraDto[]> {
    const cameras = await this.prisma.camera.findMany({
      where: { keySealed: { not: null } },
      select: { id: true, name: true, keyHash: true, keySealed: true, stall: { select: { code: true } } },
      orderBy: { createdAt: 'asc' },
    });
    const watched: VisionCameraDto[] = [];
    for (const camera of cameras) {
      const key = unseal(camera.keySealed!, this.keySecret);
      // Sealed under another secret, or not this camera's key any more.
      if (!key || sha256(key) !== camera.keyHash) continue;
      watched.push({ cameraId: camera.id, stall: camera.stall.code, name: camera.name, key });
    }
    return watched;
  }

  /** The camera [apiKey] belongs to, or null. */
  async byKey(apiKey: string): Promise<Camera | null> {
    if (!apiKey.startsWith(KEY_PREFIX)) return null;
    return this.prisma.camera.findUnique({ where: { keyHash: sha256(apiKey) } });
  }

  /** Records that [camera]'s pipeline was heard from, at most every 30 seconds. */
  async touch(camera: Camera): Promise<void> {
    const last = camera.lastSeenAt?.getTime() ?? 0;
    const silence = Date.now() - last;
    if (silence < SEEN_WRITE_INTERVAL_MS) return;
    await this.prisma.camera.update({
      where: { id: camera.id },
      data: { lastSeenAt: new Date() },
    });
    this.realtime.adminChanged('cameras');
    // Back after falling quiet: the owner's app shows the AI watching again.
    if (silence >= PIPELINE_QUIET_MS) {
      const horse = await this.prisma.horse.findUnique({
        where: { stallId: camera.stallId },
        select: { id: true, ownerId: true },
      });
      if (horse) this.realtime.horseDayUpdated(horse.id, horse.ownerId);
    }
  }

  /**
   * Keeps what [camera]'s pipeline says it sees now, from its heartbeat. A
   * heartbeat that says nothing about it leaves the last status alone.
   */
  async report(camera: Camera, body: HeartbeatDto): Promise<void> {
    if (body.posture === undefined && body.person === undefined && body.horse === undefined) {
      return;
    }
    const before = camera.visionStatus as unknown as VisionStatus | null;
    const status: VisionStatus = {
      posture: body.posture ?? null,
      confidence: body.posture ? (body.confidence ?? null) : null,
      person: body.person ?? false,
      ...(body.horse !== undefined ? { horse: body.horse } : {}),
      ...(body.doing !== undefined ? { doing: body.doing } : {}),
      ...(body.outSince ? { outSince: body.outSince } : {}),
      at: new Date().toISOString(),
    };
    await this.prisma.camera.update({
      where: { id: camera.id },
      data: { visionStatus: status as unknown as Prisma.InputJsonObject },
    });
    if (
      before?.posture !== status.posture ||
      before?.person !== status.person ||
      before?.horse !== status.horse ||
      before?.doing !== status.doing
    ) {
      this.realtime.adminChanged('cameras');
    }
    // Gone out, or back: the owner's day counts the spell out as it runs.
    if (before?.outSince !== status.outSince) {
      const horse = await this.prisma.horse.findUnique({
        where: { stallId: camera.stallId },
        select: { id: true, ownerId: true },
      });
      if (horse) this.realtime.horseDayUpdated(horse.id, horse.ownerId);
    }
  }

  /** Seals the keys apart from anything else the access secret signs. */
  private get keySecret(): string {
    return `${this.config.jwtAccessSecret}:camera-keys`;
  }

  private async find(id: string): Promise<Camera> {
    const camera = await this.prisma.camera.findUnique({ where: { id } });
    if (!camera) throw new NotFoundException('Camera not found');
    return camera;
  }

  private async assertStall(stallId: string): Promise<void> {
    const stall = await this.prisma.stall.findUnique({ where: { id: stallId } });
    if (!stall) throw new BadRequestException('Stall not found');
  }

  /**
   * Tells admins, and the owners of the horses in [stallIds]: whether a
   * horse has a camera to watch is part of what their app shows.
   */
  private async announce(stallIds: string[]): Promise<void> {
    this.realtime.adminChanged('cameras');
    const horses = await this.prisma.horse.findMany({
      where: { stallId: { in: stallIds } },
      select: { ownerId: true },
    });
    this.realtime.stableChanged(...horses.map((horse) => horse.ownerId));
  }
}
