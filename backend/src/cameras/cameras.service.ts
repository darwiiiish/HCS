import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Camera } from '@prisma/client';
import { randomSecret, sha256 } from '../common/crypto';
import { MediaRelayService } from '../media/media-relay.service';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeService } from '../realtime/realtime.service';
import {
  CameraDto,
  cameraView,
  CreateCameraDto,
  toCameraDto,
  UpdateCameraDto,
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
        lastSeenAt: null,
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
      data: { keyPrefix: null, keyHash: null, lastSeenAt: null },
      select: cameraView,
    });
    this.realtime.adminChanged('cameras');
    return toCameraDto(camera);
  }

  /** The camera [apiKey] belongs to, or null. */
  async byKey(apiKey: string): Promise<Camera | null> {
    if (!apiKey.startsWith(KEY_PREFIX)) return null;
    return this.prisma.camera.findUnique({ where: { keyHash: sha256(apiKey) } });
  }

  /** Records that [camera]'s pipeline was heard from, at most every 30 seconds. */
  async touch(camera: Camera): Promise<void> {
    const last = camera.lastSeenAt?.getTime() ?? 0;
    if (Date.now() - last < SEEN_WRITE_INTERVAL_MS) return;
    await this.prisma.camera.update({
      where: { id: camera.id },
      data: { lastSeenAt: new Date() },
    });
    this.realtime.adminChanged('cameras');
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
