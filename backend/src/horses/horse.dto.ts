import { CoatPreset, HorseStatus, Prisma } from '@prisma/client';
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
} from 'class-validator';
import { num } from '../common/number';
import { DayTargets } from '../days/day-summary';

/** What a horse query has to include for [toHorseDto]. */
export const horseView = {
  owner: { select: { id: true, fullName: true, email: true } },
  stall: {
    select: {
      id: true,
      code: true,
      label: true,
      cameras: {
        select: { streamUrl: true },
        where: { streamUrl: { not: null } },
        orderBy: { name: 'asc' },
        take: 1,
      },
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
  status: HorseStatus;
  groomName: string;
  targets: {
    waterLitres: number;
    feedKg: number;
    activeHours: number;
    careVisits: number;
  };
  stall: {
    id: string;
    code: string;
    label: string | null;
    /** The stall camera's live stream, when one is configured. */
    streamUrl: string | null;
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
    status: horse.status,
    groomName: horse.groomName,
    targets: {
      waterLitres: num(horse.dailyWaterTargetL),
      feedKg: num(horse.dailyFeedKg),
      activeHours: num(horse.dailyActiveGoalH),
      careVisits: horse.dailyCareScheduled,
    },
    stall: horse.stall
      ? {
          id: horse.stall.id,
          code: horse.stall.code,
          label: horse.stall.label,
          streamUrl: horse.stall.cameras[0]?.streamUrl ?? null,
        }
      : null,
    owner: horse.owner,
  };
}

/** The targets a horse's day and reports are measured against. */
export function targetsOf(horse: {
  dailyWaterTargetL: Prisma.Decimal;
  dailyFeedKg: Prisma.Decimal;
  dailyActiveGoalH: Prisma.Decimal;
  dailyCareScheduled: number;
  groomName: string;
}): DayTargets {
  return {
    waterLitres: num(horse.dailyWaterTargetL),
    feedKg: num(horse.dailyFeedKg),
    activeHours: num(horse.dailyActiveGoalH),
    careVisits: horse.dailyCareScheduled,
    groomName: horse.groomName,
  };
}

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
  @IsEnum(HorseStatus)
  status?: HorseStatus;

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

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(24)
  dailyActiveGoalH?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(50)
  dailyCareScheduled?: number;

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

  @IsOptional() @IsEnum(HorseStatus)
  status?: HorseStatus;

  @IsOptional() @IsString() @MaxLength(80)
  groomName?: string;

  @IsOptional() @IsNumber() @Min(0) @Max(200)
  dailyWaterTargetL?: number;

  @IsOptional() @IsNumber() @Min(0) @Max(100)
  dailyFeedKg?: number;

  @IsOptional() @IsNumber() @Min(0) @Max(24)
  dailyActiveGoalH?: number;

  @IsOptional() @IsInt() @Min(0) @Max(50)
  dailyCareScheduled?: number;

  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsUUID()
  ownerId?: string | null;

  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsUUID()
  stallId?: string | null;
}
