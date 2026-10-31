import { Prisma } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import { IsOptional, IsString, MaxLength, MinLength, ValidateNested } from 'class-validator';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export type VitalName = 'hydration' | 'nutrition' | 'activity' | 'care';

const VITALS: VitalName[] = ['hydration', 'nutrition', 'activity', 'care'];

/** What a goal's "why" sheet says, in each of the app's languages. */
export interface GoalNote {
  en: string;
  ar: string;
  he: string;
}

/** A horse's own words for the vitals it has them for. */
export type GoalNotes = Partial<Record<VitalName, GoalNote>>;

/** The longest a "why" text may be. */
export const MAX_NOTE = 2000;

/** One vital's words, as the admin website sends them; English is required. */
export class GoalNoteDto {
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(MAX_NOTE)
  en: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(MAX_NOTE)
  ar?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(MAX_NOTE)
  he?: string;
}

/** A horse's own "why" words; a vital absent or null has none (the stable's). */
export class GoalNotesDto {
  @IsOptional() @ValidateNested() @Type(() => GoalNoteDto)
  hydration?: GoalNoteDto | null;

  @IsOptional() @ValidateNested() @Type(() => GoalNoteDto)
  nutrition?: GoalNoteDto | null;

  @IsOptional() @ValidateNested() @Type(() => GoalNoteDto)
  activity?: GoalNoteDto | null;

  @IsOptional() @ValidateNested() @Type(() => GoalNoteDto)
  care?: GoalNoteDto | null;
}

/** [dto] as kept on the horse: only the vitals it has words for. */
export function notesToKeep(dto: GoalNotesDto): Prisma.InputJsonValue {
  const kept: GoalNotes = {};
  for (const vital of VITALS) {
    const note = dto[vital];
    if (note?.en) kept[vital] = { en: note.en, ar: note.ar ?? '', he: note.he ?? '' };
  }
  return kept as Prisma.InputJsonValue;
}

/** A horse's notes as kept, read back; anything malformed is left out. */
export function notesOf(json: Prisma.JsonValue): GoalNotes {
  const notes: GoalNotes = {};
  if (!json || typeof json !== 'object' || Array.isArray(json)) return notes;
  for (const vital of VITALS) {
    const note = (json as Record<string, unknown>)[vital] as Partial<GoalNote> | undefined;
    if (note && typeof note.en === 'string' && note.en) {
      notes[vital] = { en: note.en, ar: note.ar ?? '', he: note.he ?? '' };
    }
  }
  return notes;
}
