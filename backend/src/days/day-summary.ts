import { EventKind, HorseEvent, Prisma } from '@prisma/client';
import { clamp01, num, round } from '../core/number';
import {
  ActivityData,
  CareData,
  Clipped,
  DrinkData,
  FeedData,
  PostureData,
  PostureKind,
} from './event-data';

/** The daily targets a horse's day is measured against. */
export interface DayTargets {
  waterLitres: number;
  feedKg: number;
  activeHours: number;
  careVisits: number;
  groomName: string;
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

/**
 * Something about the horse's day an owner should look at now:
 *   long_lie  lying down for longer than LONG_LIE_MINUTES (a colic warning).
 */
export interface DayAlert {
  kind: 'long_lie';
  since: string;
  minutes: number;
}

/** Whether a YOLO pipeline is watching the horse's stall today. */
export interface DayVision {
  /** Heard from in the last few minutes. */
  watching: boolean;
  lastSeenAt: string | null;
  /** Whether the camera sees the horse in its stall now; null when it cannot tell. */
  inStall: boolean | null;
  /** A person in the stall now. */
  person: boolean;
  /** At a feeder or waterer now. */
  doing: 'eating' | 'drinking' | null;
}

/** One horse's day, in the shape the app's dashboard reads (HorseDay). */
export interface HorseDayDto {
  date: string;
  wellness: number;
  hydration: {
    target: number;
    events: { at: string; seconds: number; litres: number; clip: string | null }[];
  };
  nutrition: {
    consumed: number;
    ration: number;
    feeds: { name: string; at: string; minutes: number; kilograms: number; clip: string | null }[];
  };
  activity: {
    score: number;
    goalHours: number;
    sessions: {
      name: string;
      at: string;
      minutes: number;
      place: ActivityData['place'];
      location: string | null;
      clip: string | null;
    }[];
  };
  care: {
    groom: string;
    scheduled: number;
    entries: { task: string; note: string; at: string; minutes: number; clip: string | null }[];
  };
  /** Oldest first; the last entry is what the horse is doing now. */
  behaviour: { kind: PostureKind; at: string; minutes: number | null; clip: string | null }[];
  /** When the horse was out of its stall, newest first: left at [at], back at [until]. */
  away: { at: string; until: string; minutes: number; clip: string | null }[];
  /** Only while the day is running; empty once it is over. */
  alerts: DayAlert[];
  /** Today only, and only for a stall with a keyed camera; else null. */
  vision: DayVision | null;
}

/** The day's figures, before they are laid out for the app. */
export interface DayTotals {
  litres: number;
  kilograms: number;
  eaten: number;
  activeHours: number;
  careVisits: number;
  rolls: number;
  lyingMinutes: number;
  wellness: number;
}

export interface DaySummary {
  day: HorseDayDto;
  totals: DayTotals;
}

/** How long a horse may lie down before its owner is alerted, by default. */
export const DEFAULT_LONG_LIE_MINUTES = 180;

/**
 * Lays [events] out as the horse's day [date], running [start] to [end].
 *
 * [events] are the day's events, plus optionally the posture the horse was
 * already in when the day began. While the day is still running (now <
 * end) the targets are pro-rated by how much of it has gone, so a horse that
 * has drunk a third of its water by 8am is on track, not failing, and a
 * horse lying down for [longLieMinutes] or more raises an alert.
 */
export function summariseDay(
  events: HorseEvent[],
  targets: DayTargets,
  window: { date: string; start: Date; end: Date },
  now: Date = new Date(),
  longLieMinutes: number = DEFAULT_LONG_LIE_MINUTES,
): DaySummary {
  const of = (kind: EventKind) =>
    events.filter((e) => e.kind === kind);
  const newestFirst = (a: HorseEvent, b: HorseEvent) =>
    b.startedAt.getTime() - a.startedAt.getTime();
  const inDay = (e: HorseEvent) => e.startedAt >= window.start;

  const drinks = of(EventKind.drink).filter(inDay).sort(newestFirst);
  const feeds = of(EventKind.feed).filter(inDay).sort(newestFirst);
  const care = of(EventKind.care).filter(inDay).sort(newestFirst);
  const away = of(EventKind.away).filter(inDay).sort(newestFirst);
  // The stall camera cannot follow the horse outside, so each spell out of
  // the stall counts as time on the move there, beside the movement it saw.
  const sessions = [...of(EventKind.activity).filter(inDay), ...away.map(asOuting)].sort(
    newestFirst,
  );
  const postures = of(EventKind.posture).sort(
    (a, b) => a.startedAt.getTime() - b.startedAt.getTime(),
  );

  const litres = sum(drinks, (e) => (e.data as unknown as DrinkData).litres);
  const kilograms = sum(feeds, (e) => (e.data as unknown as FeedData).kilograms);
  const activeMinutes = sum(sessions, (e) => minutesOf(e, now));
  const activeHours = activeMinutes / 60;
  const careVisits = care.length;
  const rolls = postures.filter(
    (e) => inDay(e) && (e.data as unknown as PostureData).posture === 'rolling',
  ).length;
  const lyingMinutes = sum(
    postures.filter(
      (e) => (e.data as unknown as PostureData).posture === 'lying_down',
    ),
    (e) => minutesOf(e, now),
  );

  const eaten = targets.feedKg > 0 ? clamp01(kilograms / targets.feedKg) : 0;
  const quality = weightedQuality(sessions, now);
  const activityScore = quality ?? clamp01(activeHours / (targets.activeHours || 1));

  const share = dayShareElapsed(window, now);
  const wellness = wellnessScore({
    hydration: ratio(litres, targets.waterLitres * share),
    nutrition: ratio(kilograms, targets.feedKg * share),
    activityTime: ratio(activeHours, targets.activeHours * share),
    activityQuality: quality,
    care: ratio(careVisits, targets.careVisits * share),
    rolls,
  });

  const day: HorseDayDto = {
    date: window.date,
    wellness: round(wellness, 3),
    hydration: {
      target: targets.waterLitres,
      events: drinks.map((e) => ({
        at: e.startedAt.toISOString(),
        seconds: Math.round(secondsOf(e, now)),
        litres: round((e.data as unknown as DrinkData).litres),
        clip: clipOf(e),
      })),
    },
    nutrition: {
      consumed: round(eaten, 3),
      ration: targets.feedKg,
      feeds: feeds.map((e) => {
        const d = e.data as unknown as FeedData;
        return {
          name: d.name,
          at: e.startedAt.toISOString(),
          minutes: Math.round(minutesOf(e, now)),
          kilograms: round(d.kilograms),
          clip: clipOf(e),
        };
      }),
    },
    activity: {
      score: round(activityScore, 3),
      goalHours: targets.activeHours,
      sessions: sessions.map((e) => {
        const d = e.data as unknown as ActivityData;
        return {
          name: d.name,
          at: e.startedAt.toISOString(),
          minutes: Math.round(minutesOf(e, now)),
          place: d.place,
          location: d.location ?? null,
          clip: clipOf(e),
        };
      }),
    },
    care: {
      groom: targets.groomName,
      scheduled: targets.careVisits,
      entries: care.map((e) => {
        const d = e.data as unknown as CareData;
        return {
          task: d.task,
          note: d.note,
          clip: clipOf(e),
          at: e.startedAt.toISOString(),
          minutes: Math.round(minutesOf(e, now)),
        };
      }),
    },
    behaviour: postures.map((e) => ({
      kind: (e.data as unknown as PostureData).posture,
      at: e.startedAt.toISOString(),
      minutes: e.endedAt ? Math.round(minutesOf(e, now)) : null,
      clip: clipOf(e),
    })),
    away: away.map((e) => ({
      at: e.startedAt.toISOString(),
      until: (e.endedAt ?? now).toISOString(),
      minutes: Math.round(minutesOf(e, now)),
      clip: clipOf(e),
    })),
    alerts: now < window.end ? alertsOf(postures.at(-1), now, longLieMinutes) : [],
    vision: null,
  };

  return {
    day,
    totals: {
      litres: round(litres),
      kilograms: round(kilograms),
      eaten: round(eaten, 3),
      activeHours: round(activeHours),
      careVisits,
      rolls,
      lyingMinutes: Math.round(lyingMinutes),
      wellness: round(wellness, 3),
    },
  };
}

/**
 * The overall 0-1 score: how close the horse came to each of its targets,
 * weighted, less a little for repeated rolling (a colic warning sign).
 * Each part is already 0-1.
 */
export function wellnessScore(parts: {
  hydration: number;
  nutrition: number;
  activityTime: number;
  activityQuality: number | null;
  care: number;
  rolls: number;
}): number {
  const activity =
    parts.activityQuality === null
      ? parts.activityTime
      : 0.6 * parts.activityTime + 0.4 * parts.activityQuality;
  const base =
    0.3 * parts.hydration +
    0.3 * parts.nutrition +
    0.25 * activity +
    0.15 * parts.care;
  const rollingPenalty = Math.min(0.2, Math.max(0, parts.rolls - 2) * 0.05);
  return clamp01(base - rollingPenalty);
}

/** The alerts raised by [current], the posture the horse is in now. */
function alertsOf(
  current: HorseEvent | undefined,
  now: Date,
  longLieMinutes: number,
): DayAlert[] {
  if (!current || current.endedAt) return [];
  if ((current.data as unknown as PostureData).posture !== 'lying_down') return [];
  const minutes = Math.round(minutesOf(current, now));
  if (minutes < longLieMinutes) return [];
  return [{ kind: 'long_lie', since: current.startedAt.toISOString(), minutes }];
}

/** How much of the day has gone, 0.05-1; 1 for a day that is over. */
function dayShareElapsed(window: { start: Date; end: Date }, now: Date): number {
  if (now >= window.end) return 1;
  const total = window.end.getTime() - window.start.getTime();
  const gone = now.getTime() - window.start.getTime();
  return Math.min(1, Math.max(0.05, gone / total));
}

function ratio(actual: number, expected: number): number {
  return expected > 0 ? clamp01(actual / expected) : 1;
}

function secondsOf(e: HorseEvent, now: Date): number {
  const end = e.endedAt ?? now;
  return Math.max(0, (end.getTime() - e.startedAt.getTime()) / 1000);
}

function minutesOf(e: HorseEvent, now: Date): number {
  return secondsOf(e, now) / 60;
}

/** Name of the activity session a spell out of the stall becomes. */
export const OUTING_NAME = 'Out of the Stall';

/** A spell out of the stall, as an activity session outside it. */
function asOuting(e: HorseEvent): HorseEvent {
  const data: ActivityData & Clipped = { name: OUTING_NAME, place: 'paddock' };
  const clip = clipOf(e);
  if (clip) data.clip = clip;
  return { ...e, kind: EventKind.activity, data: data as unknown as Prisma.JsonObject };
}

/** The stall camera's clip of [e], played through /me/horses/:id/recordings. */
function clipOf(e: HorseEvent): string | null {
  return (e.data as unknown as Clipped).clip ?? null;
}

function sum<T>(items: T[], value: (item: T) => number): number {
  return items.reduce((total, item) => total + (Number(value(item)) || 0), 0);
}

/** Duration-weighted mean of the sessions' quality, or null if none has one. */
function weightedQuality(sessions: HorseEvent[], now: Date): number | null {
  let weight = 0;
  let total = 0;
  for (const e of sessions) {
    const q = (e.data as unknown as ActivityData).quality;
    if (q === undefined) continue;
    const w = Math.max(1, minutesOf(e, now));
    weight += w;
    total += q * w;
  }
  return weight > 0 ? clamp01(total / weight) : null;
}
