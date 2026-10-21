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
}

/** Out of the stall: the event's start and end say when. */
export type AwayData = Record<never, never>;

/** A recording's file name, as the pipeline writes them. */
export const CLIP_NAME = /^[\w-]+\.mp4$/;

/**
 * Any event may carry the stall camera's clip of it (a file in
 * RECORDINGS_DIR): sent with the event, or attached afterwards
 * (POST /ingest/clips) once the pipeline has cut it.
 */
export interface Clipped {
  clip?: string;
  /** An away's second clip: the horse coming back in, where [clip] is it going out. */
  returnClip?: string;
}

/** The fields of an event's data that may hold one of its clips. */
export const CLIP_SLOTS = ['clip', 'returnClip'] as const;
export type ClipSlot = (typeof CLIP_SLOTS)[number];

export type EventData = (
  | DrinkData
  | FeedData
  | ActivityData
  | PostureData
  | CareData
  | AwayData
) &
  Clipped;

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
  const parsed = parseKindData(kind, d);
  if ('error' in parsed) return parsed;
  const data: EventData = { ...parsed.data };
  for (const slot of CLIP_SLOTS) {
    const clip = text(d[slot]);
    if (CLIP_NAME.test(clip)) data[slot] = clip;
  }
  return { data };
}

/** The fields particular to [kind]. */
function parseKindData(
  kind: EventKind,
  d: Record<string, unknown>,
): { data: EventData } | { error: string } {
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
      return { data: { task, note: text(d.note) } };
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
