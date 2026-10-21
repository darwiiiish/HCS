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
    /** Litres: no longer shown; kept for older apps. */
    target: number;
    /** A full day's drinking time, which the app measures it against. */
    targetSeconds: number;
    events: { at: string; seconds: number; litres: number; clip: string | null }[];
  };
  nutrition: {
    /** Share of a full day's eating time, 0-1. */
    consumed: number;
    /** Kilograms: no longer shown; kept for older apps. */
    ration: number;
    /** A full day's eating time, which the app measures it against. */
    targetSeconds: number;
    feeds: {
      name: string;
      at: string;
      minutes: number;
      seconds: number;
      kilograms: number;
      clip: string | null;
    }[];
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
  /**
   * The day's postures, oldest first; the last entry is what the horse is
   * doing now. One carried over from before the day counts from its start.
   */
  behaviour: { kind: PostureKind; at: string; minutes: number | null; clip: string | null }[];
  /**
   * What the horse was doing through the day, oldest first, one thing at a
   * time: out of its stall, else drinking or eating, else its posture. The
   * last entry is now; [seconds] is null while it is still going on.
   */
  timeline: TimelineEntry[];
  /**
   * When the horse was out of its stall, newest first: left at [at], back at
   * [until]; [clip] is it going out, [returnClip] it coming back in.
   */
  away: {
    at: string;
    until: string;
    minutes: number;
    clip: string | null;
    returnClip: string | null;
  }[];
  /** Only while the day is running; empty once it is over. */
  alerts: DayAlert[];
  /** Today only, and only for a stall with a keyed camera; else null. */
  vision: DayVision | null;
}

/** 'in' marks the horse back in its stall: always, and only, right after 'out'. */
export type TimelineKind = PostureKind | 'out' | 'in' | 'drinking' | 'eating';

/**
 * The shortest drink or feed that counts, and the shortest spell the
 * timeline shows: a flicker shorter than this folds into what was around it
 * (a roll excepted, short as it may be: it is a colic warning sign).
 */
export const MIN_SPELL_SECONDS = 30;

export interface TimelineEntry {
  kind: TimelineKind;
  at: string;
  seconds: number | null;
  clip: string | null;
}

/**
 * A day's drinking at its full: 5 to 6 minutes, in up to about 20 short drinks
 * (Kentucky Equine Research; Iowa State University Extension).
 */
export const STANDARD_DRINKING_SECONDS = 6 * 60;

/**
 * A day's eating at its full, for a stabled horse fed meals: about 5 hours
 * (5-6 h in Animals 2024, 14(8):1213; about 4 h on twice-daily meals). Time
 * with the head in the feeder area drawn on the camera, so it reads true only
 * where that area covers where the horse eats its hay.
 */
export const STANDARD_EATING_SECONDS = 5 * 3600;

/** The day's figures, before they are laid out for the app. */
export interface DayTotals {
  litres: number;
  kilograms: number;
  /** Time at the waterer, and how many drinks. */
  drinkingSeconds: number;
  drinks: number;
  /** Time at the feeder, and how many meals. */
  eatingSeconds: number;
  meals: number;
  /** How many things the cameras saw the horse do that day. */
  sightings: number;
  /** Time out of the stall, within the day. */
  outMinutes: number;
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
 * already in when the day began. Each figure is measured against its
 * full-day target, as the app shows it; while the day is still running (now
 * < end), a horse lying down for [longLieMinutes] or more raises an alert.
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

  // A head in the waterer or feeder for less than MIN_SPELL_SECONDS is not a drink or a meal.
  const lasts = (e: HorseEvent) => secondsOf(e, now) >= MIN_SPELL_SECONDS;
  const drinks = of(EventKind.drink).filter(inDay).filter(lasts).sort(newestFirst);
  const feeds = of(EventKind.feed).filter(inDay).filter(lasts).sort(newestFirst);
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
  // Clipped to the day: a horse lying down since yesterday has lain so long today.
  const within = (e: HorseEvent) => spanWithin(e, window, now);
  const lyingMinutes = sum(
    postures.filter(
      (e) => (e.data as unknown as PostureData).posture === 'lying_down',
    ),
    (e) => within(e).seconds / 60,
  );

  const eaten = targets.feedKg > 0 ? clamp01(kilograms / targets.feedKg) : 0;
  const quality = weightedQuality(sessions, now);
  const activityScore = quality ?? clamp01(activeHours / (targets.activeHours || 1));
  // Water and feed by the time spent, against a full day's standard.
  const drinkingSeconds = sum(drinks, (e) => secondsOf(e, now));
  const eatingSeconds = sum(feeds, (e) => secondsOf(e, now));
  const eatingShare = share(eatingSeconds, STANDARD_EATING_SECONDS);

  const wellness = wellnessScore({
    hydration: share(drinkingSeconds, STANDARD_DRINKING_SECONDS),
    nutrition: eatingShare,
    activity: activityScore,
    care: share(careVisits, targets.careVisits),
  });

  const day: HorseDayDto = {
    date: window.date,
    wellness: round(wellness, 3),
    hydration: {
      target: targets.waterLitres,
      targetSeconds: STANDARD_DRINKING_SECONDS,
      events: drinks.map((e) => ({
        at: e.startedAt.toISOString(),
        seconds: Math.round(secondsOf(e, now)),
        litres: round((e.data as unknown as DrinkData).litres),
        clip: clipOf(e),
      })),
    },
    nutrition: {
      consumed: round(eatingShare, 3),
      ration: targets.feedKg,
      targetSeconds: STANDARD_EATING_SECONDS,
      feeds: feeds.map((e) => {
        const d = e.data as unknown as FeedData;
        return {
          name: d.name,
          at: e.startedAt.toISOString(),
          minutes: Math.round(minutesOf(e, now)),
          seconds: Math.round(secondsOf(e, now)),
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
    behaviour: postures.map((e) => {
      const { start, seconds } = within(e);
      return {
        kind: (e.data as unknown as PostureData).posture,
        at: start.toISOString(),
        minutes: e.endedAt ? Math.round(seconds / 60) : null,
        clip: clipOf(e),
      };
    }),
    timeline: timelineOf(postures, { away, drinks, feeds }, window, now),
    away: away.map((e) => ({
      at: e.startedAt.toISOString(),
      until: (e.endedAt ?? now).toISOString(),
      minutes: Math.round(minutesOf(e, now)),
      clip: clipOf(e),
      returnClip: (e.data as unknown as Clipped).returnClip ?? null,
    })),
    alerts: now < window.end ? alertsOf(postures.at(-1), now, longLieMinutes) : [],
    vision: null,
  };

  return {
    day,
    totals: {
      litres: round(litres),
      kilograms: round(kilograms),
      drinkingSeconds: Math.round(drinkingSeconds),
      drinks: drinks.length,
      eatingSeconds: Math.round(eatingSeconds),
      meals: feeds.length,
      sightings: events.filter(inDay).length,
      outMinutes: Math.round(sum(away, (e) => within(e).seconds / 60)),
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
 * The overall 0-1 score: the plain average of the four figures the app shows
 * beside it, each already 0-1 against its full-day target.
 */
export function wellnessScore(parts: {
  hydration: number;
  nutrition: number;
  activity: number;
  care: number;
}): number {
  return clamp01((parts.hydration + parts.nutrition + parts.activity + parts.care) / 4);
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

/** How much of [whole] [part] is, 0-1; 0 with no target to reach (as the app reckons it). */
function share(part: number, whole: number): number {
  return whole > 0 ? clamp01(part / whole) : 0;
}

function secondsOf(e: HorseEvent, now: Date): number {
  const end = e.endedAt ?? now;
  return Math.max(0, (end.getTime() - e.startedAt.getTime()) / 1000);
}

function minutesOf(e: HorseEvent, now: Date): number {
  return secondsOf(e, now) / 60;
}

/** The part of [e] inside the day [window], up to [now]. */
function spanWithin(
  e: HorseEvent,
  window: { start: Date; end: Date },
  now: Date,
): { start: Date; end: Date; seconds: number } {
  const start = e.startedAt < window.start ? window.start : e.startedAt;
  const until = e.endedAt ?? now;
  const limit = now < window.end ? now : window.end;
  const end = until > limit ? limit : until;
  return { start, end, seconds: Math.max(0, (end.getTime() - start.getTime()) / 1000) };
}

/**
 * The day cut into spells of one thing each, oldest first. At any moment the
 * horse is out of its stall if an away covers it, else drinking or eating if
 * a drink or feed does, else in the posture it was last seen in; nothing
 * seen while it is out counts. Each spell out is followed by 'in', when it
 * came back. A spell shorter than MIN_SPELL_SECONDS folds into the one
 * before it, a roll excepted. A spell keeps the clip of the event that
 * starts it; one resumed after a drink or a feed has none.
 */
function timelineOf(
  postures: HorseEvent[],
  overlays: { away: HorseEvent[]; drinks: HorseEvent[]; feeds: HorseEvent[] },
  window: { start: Date; end: Date },
  now: Date,
): TimelineEntry[] {
  const running = now < window.end;
  const limit = (running ? now : window.end).getTime();
  type Span = {
    kind: TimelineKind;
    rank: number;
    from: number;
    to: number;
    open: boolean;
    ended: boolean;
    e: HorseEvent;
  };
  const spans: Span[] = [];
  const add = (e: HorseEvent, kind: TimelineKind, rank: number) => {
    const { start, end } = spanWithin(e, window, now);
    if (end.getTime() > start.getTime()) {
      spans.push({
        kind,
        rank,
        from: start.getTime(),
        to: end.getTime(),
        open: !e.endedAt,
        ended: !!e.endedAt && end.getTime() === e.endedAt.getTime(),
        e,
      });
    }
  };
  for (const e of postures) add(e, (e.data as unknown as PostureData).posture, 0);
  for (const e of overlays.drinks) add(e, 'drinking', 1);
  for (const e of overlays.feeds) add(e, 'eating', 1);
  for (const e of overlays.away) add(e, 'out', 2);

  const cuts = [...new Set(spans.flatMap((s) => [s.from, s.to]))].sort((a, b) => a - b);
  type Entry = TimelineEntry & { to: number; open: boolean; ended: boolean };
  const raw: Entry[] = [];
  for (let i = 0; i + 1 < cuts.length; i++) {
    const [from, to] = [cuts[i], cuts[i + 1]];
    const top = spans
      .filter((s) => s.from <= from && s.to >= to)
      .sort((a, b) => b.rank - a.rank || b.from - a.from)[0];
    if (!top) continue; // before the camera first saw the horse today
    raw.push({
      kind: top.kind,
      at: new Date(from).toISOString(),
      seconds: 0,
      clip: from === top.e.startedAt.getTime() ? clipOf(top.e) : null,
      to,
      open: top.open,
      ended: top.ended && to === top.to,
    });
  }

  // Joined where one thing runs on, and short flickers folded into the spell
  // before them, unless they are a roll, or what the horse is doing now.
  const entries: Entry[] = [];
  raw.forEach((entry, i) => {
    const last = entries.at(-1);
    const from = Date.parse(entry.at);
    const current = running && entry.open && i === raw.length - 1 && entry.to === limit;
    const short =
      (entry.to - from) / 1000 < MIN_SPELL_SECONDS &&
      entry.kind !== 'rolling' &&
      entry.kind !== 'out' &&
      !current;
    if (last && last.to === from && (last.kind === entry.kind || (short && last.kind !== 'out'))) {
      last.to = entry.to;
      last.open = entry.open;
      last.ended = entry.ended;
      return;
    }
    if (short) return;
    entries.push({ ...entry });
  });

  const timeline: TimelineEntry[] = [];
  entries.forEach(({ to, open, ended, ...entry }, i) => {
    timeline.push({
      ...entry,
      // Still going on: the last spell, reaching now, of an event not yet over.
      seconds:
        running && open && i === entries.length - 1 && to === limit
          ? null
          : Math.round((to - Date.parse(entry.at)) / 1000),
    });
    // Back in: the only thing that can follow a spell out.
    if (entry.kind === 'out' && ended) {
      timeline.push({ kind: 'in', at: new Date(to).toISOString(), seconds: 0, clip: null });
    }
  });
  return timeline;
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
