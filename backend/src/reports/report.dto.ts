import { DailyReport } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsISO8601,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { num } from '../core/number';
import { ReportMoment } from './narrative';

/** A day of a horse's folio, in the shape the app reads (DailyReport). */
export interface DailyReportDto {
  /** Null for today's report, which is built live and not yet stored. */
  id: string | null;
  date: string;
  title: string;
  mood: string;
  /**
   * Which stock narrative [title] and [mood] are, for the app to show in the
   * member's language; null when an admin wrote them (or the report was
   * stored before narratives had keys).
   */
  narrative: string | null;
  wellness: number;
  litres: number;
  litresTarget: number;
  kilograms: number;
  eaten: number;
  activeHours: number;
  activeGoalHours: number;
  careVisits: number;
  careScheduled: number;
  moments: ReportMoment[];
  /** True for today's live report, which will change until the day ends. */
  provisional: boolean;
  /** True when an admin has rewritten the words. */
  edited: boolean;
}

export function toReportDto(report: DailyReport): DailyReportDto {
  return {
    id: report.id,
    date: dateKey(report.date),
    title: report.title,
    mood: report.mood,
    narrative: report.narrative,
    wellness: num(report.wellness),
    litres: num(report.litres),
    litresTarget: num(report.litresTarget),
    kilograms: num(report.kilograms),
    eaten: num(report.eaten),
    activeHours: num(report.activeHours),
    activeGoalHours: num(report.activeGoalHours),
    careVisits: report.careVisits,
    careScheduled: report.careScheduled,
    moments: report.moments as unknown as ReportMoment[],
    provisional: false,
    edited: report.editedById !== null,
  };
}

/** A DATE column comes back as UTC midnight; this is its YYYY-MM-DD. */
export function dateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** YYYY-MM-DD as the Date Prisma stores in a DATE column. */
export function dateColumn(date: string): Date {
  return new Date(`${date}T00:00:00.000Z`);
}

export class ReportMomentDto {
  @IsISO8601()
  at: string;

  @IsString()
  @MaxLength(80)
  place: string;

  @IsString()
  @MinLength(1)
  @MaxLength(120)
  title: string;
}

export class UpdateReportDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  title?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  mood?: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ReportMomentDto)
  moments?: ReportMomentDto[];
}
