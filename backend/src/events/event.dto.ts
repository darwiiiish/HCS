import { EventKind, EventSource, HorseEvent } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsIn,
  IsISO8601,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { num } from '../core/number';
import { CLIP_NAME, CLIP_SLOTS, ClipSlot } from '../days/event-data';

/**
 * One detection from the YOLO pipeline watching a camera. The camera is the
 * one the key belongs to; the server works out which horse was standing in
 * its stall at [startedAt].
 */
export class IngestEventDto {
  @IsEnum(EventKind)
  kind: EventKind;

  @IsISO8601()
  startedAt: string;

  /** Required for everything but a posture, which runs until the next one. */
  @IsOptional()
  @IsISO8601()
  endedAt?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  confidence?: number;

  /** The pipeline's own id for the detection; a repeat is ignored. */
  @IsOptional()
  @IsString()
  @MaxLength(200)
  externalId?: string;

  @IsObject()
  data: Record<string, unknown>;
}

export class IngestBatchDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(500)
  @ValidateNested({ each: true })
  @Type(() => IngestEventDto)
  events: IngestEventDto[];
}

export interface IngestResult {
  accepted: number;
  duplicates: number;
  skipped: { index: number; reason: string }[];
}

/** The clip the pipeline cut of one of its detections, named by its externalId. */
export class AttachClipDto {
  @IsString()
  @MaxLength(200)
  externalId: string;

  /** A file the pipeline wrote to RECORDINGS_DIR. */
  @Matches(CLIP_NAME)
  @MaxLength(200)
  clip: string;

  /** Which of the detection's clips this is: "returnClip" for an away's coming back; "clip" when left out. */
  @IsOptional()
  @IsIn(CLIP_SLOTS)
  slot?: ClipSlot;
}

export class AttachClipsDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => AttachClipDto)
  clips: AttachClipDto[];
}

/**
 * attached: the detections that now have their clip. missing: those not
 * stored, from this camera, (yet): still in the pipeline's queue, or
 * turned down when posted.
 */
export interface AttachClipsResult {
  attached: string[];
  missing: string[];
}

/** An admin recording or correcting an event by hand. */
export class CreateEventDto {
  @IsEnum(EventKind)
  kind: EventKind;

  @IsISO8601()
  startedAt: string;

  @IsOptional()
  @IsISO8601()
  endedAt?: string;

  @IsObject()
  data: Record<string, unknown>;
}

export interface HorseEventDto {
  id: string;
  kind: EventKind;
  startedAt: Date;
  endedAt: Date | null;
  data: unknown;
  confidence: number | null;
  source: EventSource;
  stallId: string | null;
}

export function toEventDto(event: HorseEvent): HorseEventDto {
  return {
    id: event.id,
    kind: event.kind,
    startedAt: event.startedAt,
    endedAt: event.endedAt,
    data: event.data,
    confidence: event.confidence === null ? null : num(event.confidence),
    source: event.source,
    stallId: event.stallId,
  };
}
