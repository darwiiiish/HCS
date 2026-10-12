import { EventKind } from '@prisma/client';

/** The kind-specific fields of a horse event (HorseEvent.data). */
export interface DrinkData {
  litres: number;
}

export interface FeedData {
  name: string;
  kilograms: number;
}

export type ActivityPlace = 'paddock' | 'stall';

export interface ActivityData {
  name: string;
  place: ActivityPlace;
  /** Where exactly, for the report's moments ("Meadow Paddock"). */
  location?: string;
  /** How good the movement looked, 0-1: gait, variety, no distress. */
  quality?: number;
}

export type PostureKind = 'standing' | 'rolling' | 'lying_down';

export interface PostureData {
  posture: PostureKind;
}

export interface CareData {
  task: string;
  note: string;
  /** The recording of the visit (a file in RECORDINGS_DIR), if any. */
  clip?: string;
}

/** Out of the stall: the event's start and end say when. */
export type AwayData = Record<string, never>;

/** A recording's file name, as the pipeline writes them. */
export const CLIP_NAME = /^[\w-]+\.mp4$/;

export type EventData =
  | DrinkData
  | FeedData
  | ActivityData
  | PostureData
  | CareData
  | AwayData;

const POSTURES: PostureKind[] = ['standing', 'rolling', 'lying_down'];
const PLACES: ActivityPlace[] = ['paddock', 'stall'];

/**
 * Checks and normalises [raw] for an event of [kind]. Returns the cleaned
 * data, or a message saying what is wrong. Unknown fields are dropped, so
 * nothing a pipeline sends ends up stored unless it is understood.
 */
export function parseEventData(
  kind: EventKind,
  raw: unknown,
): { data: EventData } | { error: string } {
  const d = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  switch (kind) {
    case EventKind.drink: {
      const litres = positive(d.litres);
      if (litres === null) return { error: 'drink needs litres > 0' };
      return { data: { litres } };
    }
    case EventKind.feed: {
      const kilograms = positive(d.kilograms);
      if (kilograms === null) return { error: 'feed needs kilograms > 0' };
      return { data: { name: text(d.name) || 'Feed', kilograms } };
    }
    case EventKind.activity: {
      const place = d.place as ActivityPlace;
      if (!PLACES.includes(place)) {
        return { error: `activity place must be one of ${PLACES.join(', ')}` };
      }
      const quality = unit(d.quality);
      const location = text(d.location);
      return {
        data: {
          name: text(d.name) || (place === 'paddock' ? 'Paddock Time' : 'Stall Movement'),
          place,
          ...(location ? { location } : {}),
          ...(quality !== null ? { quality } : {}),
        },
      };
    }
    case EventKind.posture: {
      const posture = d.posture as PostureKind;
      if (!POSTURES.includes(posture)) {
        return { error: `posture must be one of ${POSTURES.join(', ')}` };
      }
      return { data: { posture } };
    }
    case EventKind.care: {
      const task = text(d.task);
      if (!task) return { error: 'care needs a task' };
      const clip = text(d.clip);
      return {
        data: {
          task,
          note: text(d.note),
          ...(CLIP_NAME.test(clip) ? { clip } : {}),
        },
      };
    }
    case EventKind.away:
      return { data: {} };
  }
}

function positive(value: unknown): number | null {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function unit(value: unknown): number | null {
  if (value === undefined || value === null) return null;
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : null;
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim().slice(0, 200) : '';
}
