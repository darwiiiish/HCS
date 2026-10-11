import { Prisma } from '@prisma/client';
import {
  IsBoolean,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';

/**
 * A pipeline not heard from in this long counts as stopped: its camera's
 * key shows Quiet to admins, and its horse's owner sees the AI is offline.
 */
export const PIPELINE_QUIET_MS = 5 * 60_000;

/**
 * An RTSP address, as cameras give them: rtsp:// or rtsps://, optionally
 * with credentials (rtsp://user:pass@192.168.1.20:554/stream1).
 */
const RTSP_URL = /^rtsps?:\/\/[^\s]+$/i;
const RTSP_URL_MESSAGE = 'streamUrl must be an rtsp:// or rtsps:// address';

export class CreateCameraDto {
  @IsUUID()
  stallId: string;

  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name: string;

  /** Where the relay pulls the feed from. */
  @IsOptional()
  @Matches(RTSP_URL, { message: RTSP_URL_MESSAGE })
  @MaxLength(500)
  streamUrl?: string;
}

export class UpdateCameraDto {
  @IsOptional()
  @IsUUID()
  stallId?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @Matches(RTSP_URL, { message: RTSP_URL_MESSAGE })
  @MaxLength(500)
  streamUrl?: string | null;
}

/** The postures a pipeline can see now; rolling is only ever an event. */
const SEEN_POSTURES = ['standing', 'lying_down'] as const;

/**
 * A pipeline's heartbeat: what its camera sees right now. Every field is
 * optional, so a pipeline that only says it is alive still may.
 */
export class HeartbeatDto {
  /** The horse's posture now; null when the pipeline has not settled on one. */
  @IsOptional()
  @IsIn(SEEN_POSTURES)
  posture?: (typeof SEEN_POSTURES)[number] | null;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  confidence?: number | null;

  /** Whether a person is in the stall. */
  @IsOptional()
  @IsBoolean()
  person?: boolean;
}

/** What a camera's pipeline last said it sees, and when. */
export interface VisionStatus {
  posture: HeartbeatDto['posture'];
  confidence: number | null;
  person: boolean;
  at: string;
}

/** A camera as admins see it: its RTSP address, never its key's hash. */
export interface CameraDto {
  id: string;
  stallId: string;
  name: string;
  streamUrl: string | null;
  /** The YOLO key's first characters, or null when it has none. */
  keyPrefix: string | null;
  /** When its YOLO pipeline last posted. */
  lastSeenAt: Date | null;
  /** What that pipeline last said it sees; null before its first heartbeat. */
  visionStatus: VisionStatus | null;
  createdAt: Date;
}

/** What a query must select for [toCameraDto]: everything but the hash. */
export const cameraView = {
  id: true,
  stallId: true,
  name: true,
  streamUrl: true,
  keyPrefix: true,
  lastSeenAt: true,
  visionStatus: true,
  createdAt: true,
} satisfies Prisma.CameraSelect;

export type CameraRow = Prisma.CameraGetPayload<{ select: typeof cameraView }>;

export function toCameraDto(camera: CameraRow): CameraDto {
  return {
    id: camera.id,
    stallId: camera.stallId,
    name: camera.name,
    streamUrl: camera.streamUrl,
    keyPrefix: camera.keyPrefix,
    lastSeenAt: camera.lastSeenAt,
    visionStatus: camera.visionStatus as unknown as VisionStatus | null,
    createdAt: camera.createdAt,
  };
}
