import { EventKind, EventSource, HorseEvent } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsISO8601,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { num } from '../common/number';

/**
 * One detection from a YOLO pipeline. The stall is named by camera (or the
 * source's own camera) or by stall code; the server works out which horse
 * was standing there at [startedAt].
 */
export class IngestEventDto {
  @IsOptional()
  @IsUUID()
  cameraId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  stallCode?: string;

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
