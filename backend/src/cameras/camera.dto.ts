import { Prisma } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsISO8601,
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
  ValidateNested,
} from 'class-validator';

/**
 * A pipeline not heard from in this long counts as stopped: its camera's
 * key shows Quiet to admins, and its horse's owner sees the AI is offline.
 */
export const PIPELINE_QUIET_MS = 5 * 60_000;

/**
 * Where the relay pulls a camera from: an RTSP address, as cameras give
 * them (rtsp://user:pass@192.168.1.20:554/stream1), or an HLS playlist
 * (https://…/index.m3u8), e.g. a camera on another network offered through
 * a web tunnel.
 */
const RTSP_URL = /^(rtsps?:\/\/[^\s]+|https?:\/\/[^\s]+\.m3u8(\?[^\s]*)?)$/i;
const RTSP_URL_MESSAGE = 'streamUrl must be an rtsp:// address or an https://….m3u8 playlist';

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

  /** Whether the horse is in the stall. */
  @IsOptional()
  @IsBoolean()
  horse?: boolean;

  /** Its head at a feeder or waterer now; null when neither. */
  @IsOptional()
  @IsIn(['eating', 'drinking'])
  doing?: 'eating' | 'drinking' | null;

  /** While the horse is out of the stall: since when. */
  @IsOptional()
  @IsISO8601()
  outSince?: string | null;
}

/** One box the model found in a frame: x1, y1, x2, y2 as fractions of the picture. */
export class SightBoxDto {
  @IsIn(['standing', 'lying_down', 'person', 'head'])
  label: 'standing' | 'lying_down' | 'person' | 'head';

  @IsNumber()
  @Min(0)
  @Max(1)
  score: number;

  @IsArray()
  @ArrayMaxSize(4)
  @IsNumber({}, { each: true })
  @Min(0, { each: true })
  @Max(1, { each: true })
  box: number[];
}

/**
 * What one analysed frame showed: every box, and the settled status at that
 * moment. Not stored: passed straight to the admins watching, who draw it
 * over the live video at the frame's time.
 */
export class SightDto {
  /** When the frame was captured. */
  @IsISO8601()
  at: string;

  @IsOptional()
  @IsIn(SEEN_POSTURES)
  posture?: (typeof SEEN_POSTURES)[number] | null;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  confidence?: number | null;

  /** Since when the posture holds: the first frame that showed it. */
  @IsOptional()
  @IsISO8601()
  postureSince?: string | null;

  /** A person is in this frame. */
  @IsOptional()
  @IsBoolean()
  person?: boolean;

  /** A stall visit is running (a person was seen lately). */
  @IsOptional()
  @IsBoolean()
  visit?: boolean;

  @IsOptional()
  @IsBoolean()
  horse?: boolean;

  @IsOptional()
  @IsIn(['eating', 'drinking'])
  doing?: 'eating' | 'drinking' | null;

  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => SightBoxDto)
  boxes: SightBoxDto[];
}

/**
 * A feeder or waterer in a camera's picture. The pipeline counts the time
 * the horse's head spends inside it as eating or drinking, at [rate] kg or
 * litres a minute. x, y, w, h are fractions of the picture, from top left.
 */
export class ZoneDto {
  @IsString()
  @MinLength(1)
  @MaxLength(40)
  id: string;

  @IsIn(['feed', 'water'])
  kind: 'feed' | 'water';

  @IsString()
  @MinLength(1)
  @MaxLength(60)
  label: string;

  @IsNumber()
  @Min(0)
  @Max(1)
  x: number;

  @IsNumber()
  @Min(0)
  @Max(1)
  y: number;

  @IsNumber()
  @Min(0.01)
  @Max(1)
  w: number;

  @IsNumber()
  @Min(0.01)
  @Max(1)
  h: number;

  @IsNumber()
  @Min(0.001)
  @Max(100)
  rate: number;
}

export class SetZonesDto {
  @IsArray()
  @ArrayMaxSize(12)
  @ValidateNested({ each: true })
  @Type(() => ZoneDto)
  zones: ZoneDto[];
}

/** What a camera's pipeline last said it sees, and when. */
export interface VisionStatus {
  posture: HeartbeatDto['posture'];
  confidence: number | null;
  person: boolean;
  /** Whether the horse is in view; absent from older pipelines. */
  horse?: boolean;
  doing?: 'eating' | 'drinking' | null;
  /** While the horse is out: since when; absent from older pipelines. */
  outSince?: string | null;
  at: string;
}

/** A camera for the vision pipeline to watch (GET /vision/cameras). */
export interface VisionCameraDto {
  cameraId: string;
  /** Its stall's code, for the pipeline's logs and file names. */
  stall: string;
  name: string;
  /** Its YOLO key: the pipeline reads the camera and posts with it. */
  key: string;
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
  /** Its feeder and waterer, for the pipeline. */
  zones: ZoneDto[];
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
  zones: true,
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
    zones: camera.zones as unknown as ZoneDto[],
    createdAt: camera.createdAt,
  };
}
