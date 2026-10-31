import { Vital } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsNumber,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { GoalNote, MAX_NOTE } from './goal-notes';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

/** What each vital's goal counts, and the range an admin may set it in. */
export const GOAL_UNITS: Record<Vital, { unit: 'minutes' | 'hours' | 'visits'; min: number; max: number }> = {
  hydration: { unit: 'minutes', min: 1, max: 120 },
  nutrition: { unit: 'hours', min: 0.5, max: 24 },
  // 0: no goal to reach, so the ring is not shown filling.
  activity: { unit: 'hours', min: 0, max: 24 },
  care: { unit: 'visits', min: 0, max: 50 },
};

/** At most this many sources under one vital. */
export const MAX_SOURCES = 12;

export class VitalSourceDto {
  /** Who published it, in its own words: never translated. */
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  name: string;

  @Transform(trim)
  @IsUrl({ protocols: ['https', 'http'], require_protocol: true })
  @MaxLength(500)
  url: string;

  /** What it says, in English; the app falls back to it in a language left blank. */
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  summaryEn: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(1000)
  summaryAr?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(1000)
  summaryHe?: string;
}

/**
 * A vital's goal for the whole stable, what its "why" sheet says above the
 * sources ({goal} standing for the number; English empty for the app's own
 * words), and its sources in the order shown.
 */
export class UpdateVitalDto {
  /** Minutes (hydration), hours (nutrition, activity) or visits (care); see GOAL_UNITS. */
  @IsNumber({ maxDecimalPlaces: 2 })
  target: number;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(MAX_NOTE)
  whyEn?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(MAX_NOTE)
  whyAr?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(MAX_NOTE)
  whyHe?: string;

  @IsArray()
  @ArrayMaxSize(MAX_SOURCES)
  @ValidateNested({ each: true })
  @Type(() => VitalSourceDto)
  sources: VitalSourceDto[];
}

export interface VitalSourceView {
  name: string;
  url: string;
  summary: { en: string; ar: string; he: string };
}

/** One vital as admins edit it and the app shows it. */
export interface VitalView {
  vital: Vital;
  target: number;
  unit: 'minutes' | 'hours' | 'visits';
  min: number;
  max: number;
  /** What the "why" sheet says above the sources; English empty: the app's own. */
  why: GoalNote;
  sources: VitalSourceView[];
  updatedAt: Date;
}
