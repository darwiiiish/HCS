import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { VisionSource } from '@prisma/client';
import { IsBoolean, IsOptional, IsString, IsUUID, MaxLength, MinLength, ValidateIf } from 'class-validator';
import { randomSecret, sha256 } from '../common/crypto';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeService } from '../realtime/realtime.service';

export class CreateVisionSourceDto {
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name: string;

  /** The camera this pipeline watches, if it watches only one. */
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsUUID()
  cameraId?: string | null;
}

export class UpdateVisionSourceDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsUUID()
  cameraId?: string | null;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export interface VisionSourceDto {
  id: string;
  name: string;
  /** The first characters of the key, so admins can tell keys apart. */
  keyPrefix: string;
  cameraId: string | null;
  isActive: boolean;
  lastSeenAt: Date | null;
  createdAt: Date;
}

const KEY_PREFIX = 'hcs_';
/** How often a source's last-seen time is written; ingest may be busy. */
const SEEN_WRITE_INTERVAL_MS = 30_000;

/**
 * API keys for the YOLO pipelines that post detections. A key is shown once,
 * when it is created, and only its SHA-256 is kept.
 */
@Injectable()
export class VisionSourcesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeService,
  ) {}

  async list(): Promise<VisionSourceDto[]> {
    const sources = await this.prisma.visionSource.findMany({
      orderBy: { createdAt: 'desc' },
    });
    return sources.map(toDto);
  }

  /** Creates a source and returns its key; the only time it is readable. */
  async create(body: CreateVisionSourceDto): Promise<VisionSourceDto & { apiKey: string }> {
    if (body.cameraId) await this.assertCamera(body.cameraId);
    const apiKey = KEY_PREFIX + randomSecret(32);
    const source = await this.prisma.visionSource.create({
      data: {
        name: body.name.trim(),
        cameraId: body.cameraId ?? null,
        keyPrefix: apiKey.slice(0, KEY_PREFIX.length + 6),
        keyHash: sha256(apiKey),
      },
    });
    this.realtime.adminChanged('vision-sources');
    return { ...toDto(source), apiKey };
  }

  async update(id: string, body: UpdateVisionSourceDto): Promise<VisionSourceDto> {
    await this.find(id);
    if (body.cameraId) await this.assertCamera(body.cameraId);
    const source = await this.prisma.visionSource.update({
      where: { id },
      data: {
        name: body.name?.trim(),
        cameraId: body.cameraId,
        isActive: body.isActive,
      },
    });
    this.realtime.adminChanged('vision-sources');
    return toDto(source);
  }

  async remove(id: string): Promise<void> {
    await this.find(id);
    await this.prisma.visionSource.delete({ where: { id } });
    this.realtime.adminChanged('vision-sources');
  }

  /** The active source [apiKey] belongs to, or null. */
  async authenticate(apiKey: string): Promise<VisionSource | null> {
    if (!apiKey.startsWith(KEY_PREFIX)) return null;
    const source = await this.prisma.visionSource.findUnique({
      where: { keyHash: sha256(apiKey) },
    });
    return source?.isActive ? source : null;
  }

  /** Records that [source] was heard from, at most every 30 seconds. */
  async touch(source: VisionSource): Promise<void> {
    const last = source.lastSeenAt?.getTime() ?? 0;
    if (Date.now() - last < SEEN_WRITE_INTERVAL_MS) return;
    await this.prisma.visionSource.update({
      where: { id: source.id },
      data: { lastSeenAt: new Date() },
    });
    this.realtime.adminChanged('vision-sources');
  }

  private async find(id: string): Promise<VisionSource> {
    const source = await this.prisma.visionSource.findUnique({ where: { id } });
    if (!source) throw new NotFoundException('Vision source not found');
    return source;
  }

  private async assertCamera(cameraId: string): Promise<void> {
    const camera = await this.prisma.camera.findUnique({ where: { id: cameraId } });
    if (!camera) throw new BadRequestException('Camera not found');
  }
}

function toDto(source: VisionSource): VisionSourceDto {
  return {
    id: source.id,
    name: source.name,
    keyPrefix: source.keyPrefix,
    cameraId: source.cameraId,
    isActive: source.isActive,
    lastSeenAt: source.lastSeenAt,
    createdAt: source.createdAt,
  };
}
