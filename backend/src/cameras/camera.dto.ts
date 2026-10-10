import { Prisma } from '@prisma/client';
import {
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';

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
    createdAt: camera.createdAt,
  };
}
