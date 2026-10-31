import { CoatPreset, Prisma } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { num } from '../core/number';
import { GoalNotes, GoalNotesDto, notesOf } from '../vitals/goal-notes';

/** What a horse query has to include for [toHorseDto]. */
export const horseView = {
  owner: { select: { id: true, fullName: true, email: true } },
  stall: {
    select: {
      id: true,
      code: true,
      label: true,
      _count: { select: { cameras: { where: { streamUrl: { not: null } } } } },
    },
  },
} satisfies Prisma.HorseInclude;

export type HorseWithView = Prisma.HorseGetPayload<{ include: typeof horseView }>;

/** A horse as both the app and the admin website read it. */
export interface HorseDto {
  id: string;
  name: string;
  breed: string;
  age: number;
  birthYear: number;
  heightHands: number;
  discipline: string;
  coat: string;
  coatPreset: CoatPreset;
  lineage: string;
  groomName: string;
  targets: {
    waterLitres: number;
    feedKg: number;
  };
  /**
   * The horse's own goal for each vital; null follows the stable's
   * (/admin/vitals).
   */
  goals: {
    drinkingMinutes: number | null;
    eatingHours: number | null;
    activeHours: number | null;
    careVisits: number | null;
  };
  /** The horse's own words for its vitals' "why" sheets; the stable's elsewhere. */
  goalNotes: GoalNotes;
  stall: {
    id: string;
    code: string;
    label: string | null;
    /** How many of the stall's cameras can be watched live. */
    cameras: number;
  } | null;
  owner: { id: string; fullName: string; email: string } | null;
}

export function toHorseDto(horse: HorseWithView, today = new Date()): HorseDto {
  return {
    id: horse.id,
    name: horse.name,
    breed: horse.breed,
    age: Math.max(0, today.getFullYear() - horse.birthYear),
    birthYear: horse.birthYear,
    heightHands: num(horse.heightHands),
    discipline: horse.discipline,
    coat: horse.coatLabel,
    coatPreset: horse.coatPreset,
    lineage: horse.lineage,
    groomName: horse.groomName,
    targets: {
      waterLitres: num(horse.dailyWaterTargetL),
      feedKg: num(horse.dailyFeedKg),
    },
    goals: {
      drinkingMinutes: orNull(horse.drinkingGoalMin),
      eatingHours: orNull(horse.eatingGoalH),
      activeHours: orNull(horse.dailyActiveGoalH),
      careVisits: horse.dailyCareScheduled,
    },
    goalNotes: notesOf(horse.goalNotes),
    stall: horse.stall
      ? {
          id: horse.stall.id,
          code: horse.stall.code,
          label: horse.stall.label,
          cameras: horse.stall._count.cameras,
        }
      : null,
    owner: horse.owner,
  };
}

const orNull = (value: Prisma.Decimal | null) => (value === null ? null : num(value));

const THIS_YEAR = new Date().getFullYear();

export class CreateHorseDto {
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  name: string;

  @IsString()
  @MinLength(1)
  @MaxLength(80)
  breed: string;

  @IsInt()
  @Min(1950)
  @Max(THIS_YEAR)
  birthYear: number;

  /** Height at the withers, in hands. */
  @IsNumber({ maxDecimalPlaces: 1 })
  @Min(8)
  @Max(20)
  heightHands: number;

  @IsString()
  @MaxLength(80)
  discipline: string;

  /** The coat as people describe it, e.g. "Dapple grey". */
  @IsString()
  @MaxLength(80)
  coat: string;

  /** Which of the 3D model's coats the horse is drawn in. */
  @IsEnum(CoatPreset)
  coatPreset: CoatPreset;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  lineage?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  groomName?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(200)
  dailyWaterTargetL?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  dailyFeedKg?: number;

  /**
   * The horse's own goal for each vital, in place of the stable's
   * (/admin/vitals): minutes of drinking, hours of eating, hours out of the
   * stall, care visits. Absent or null follows the stable's.
   */
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 1 })
  @Min(1)
  @Max(120)
  drinkingGoalMinutes?: number | null;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 1 })
  @Min(0.5)
  @Max(24)
  eatingGoalHours?: number | null;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 1 })
  @Min(0)
  @Max(24)
  dailyActiveGoalH?: number | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(50)
  dailyCareScheduled?: number | null;

  /**
   * The horse's own words for its vitals' "why" sheets ({goal} for the
   * number); a vital absent or null follows the stable's.
   */
  @IsOptional()
  @ValidateNested()
  @Type(() => GoalNotesDto)
  goalNotes?: GoalNotesDto;

  /** The member who owns the horse; null or absent leaves it unassigned. */
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsUUID()
  ownerId?: string | null;

  /** The stall it stands in; null or absent leaves it without one. */
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsUUID()
  stallId?: string | null;
}

/** Every field optional; ownerId / stallId null unassigns. */
export class UpdateHorseDto {
  @IsOptional() @IsString() @MinLength(1) @MaxLength(80)
  name?: string;

  @IsOptional() @IsString() @MinLength(1) @MaxLength(80)
  breed?: string;

  @IsOptional() @IsInt() @Min(1950) @Max(THIS_YEAR)
  birthYear?: number;

  @IsOptional() @IsNumber({ maxDecimalPlaces: 1 }) @Min(8) @Max(20)
  heightHands?: number;

  @IsOptional() @IsString() @MaxLength(80)
  discipline?: string;

  @IsOptional() @IsString() @MaxLength(80)
  coat?: string;

  @IsOptional() @IsEnum(CoatPreset)
  coatPreset?: CoatPreset;

  @IsOptional() @IsString() @MaxLength(160)
  lineage?: string;

  @IsOptional() @IsString() @MaxLength(80)
  groomName?: string;

  @IsOptional() @IsNumber() @Min(0) @Max(200)
  dailyWaterTargetL?: number;

  @IsOptional() @IsNumber() @Min(0) @Max(100)
  dailyFeedKg?: number;

  /** As on CreateHorseDto; null goes back to the stable's goal. */
  @IsOptional() @IsNumber({ maxDecimalPlaces: 1 }) @Min(1) @Max(120)
  drinkingGoalMinutes?: number | null;

  @IsOptional() @IsNumber({ maxDecimalPlaces: 1 }) @Min(0.5) @Max(24)
  eatingGoalHours?: number | null;

  @IsOptional() @IsNumber({ maxDecimalPlaces: 1 }) @Min(0) @Max(24)
  dailyActiveGoalH?: number | null;

  @IsOptional() @IsInt() @Min(0) @Max(50)
  dailyCareScheduled?: number | null;

  /** As on CreateHorseDto; sent, it replaces all four. */
  @IsOptional() @ValidateNested() @Type(() => GoalNotesDto)
  goalNotes?: GoalNotesDto;

  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsUUID()
  ownerId?: string | null;

  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsUUID()
  stallId?: string | null;
}
