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
  /** A full day's drinking, and eating, time. */
  drinkingSeconds: number;
  eatingSeconds: number;
  activeHours: number;
  careVisits: number;
  groomName: string;
}

/**
 * The stable-wide goals of the four vitals, as admins set them
 * (VitalsService), which any horse may override.
 */
export interface StableGoals {
  drinkingMinutes: number;
  eatingHours: number;
  activeHours: number;
  careVisits: number;
}

/**
 * The targets a horse's day and reports are measured against: the horse's
 * own goal for each vital where it has one, the stable's otherwise.
 */
export function targetsOf(
  horse: {
    dailyWaterTargetL: Prisma.Decimal;
    dailyFeedKg: Prisma.Decimal;
    drinkingGoalMin: Prisma.Decimal | null;
    eatingGoalH: Prisma.Decimal | null;
    dailyActiveGoalH: Prisma.Decimal | null;
    dailyCareScheduled: number | null;
    groomName: string;
  },
  stable: StableGoals = DEFAULT_GOALS,
): DayTargets {
  const own = (value: Prisma.Decimal | number | null, otherwise: number) =>
    value === null ? otherwise : num(value);
  return {
    waterLitres: num(horse.dailyWaterTargetL),
    feedKg: num(horse.dailyFeedKg),
    drinkingSeconds: Math.round(own(horse.drinkingGoalMin, stable.drinkingMinutes) * 60),
    eatingSeconds: Math.round(own(horse.eatingGoalH, stable.eatingHours) * 3600),
    activeHours: own(horse.dailyActiveGoalH, stable.activeHours),
    careVisits: own(horse.dailyCareScheduled, stable.careVisits),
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
  /** Since when the horse has been out of its stall, while every camera says it is. */
  outSince: string | null;
}

/** One horse's day, in the shape the app's dashboard reads (HorseDay). */
export interface HorseDayDto {
  date: string;
  /**
   * The horse's own words for its vitals' "why" sheets, where it has them
   * (in place of the stable's, which come with /me/vitals).
   */
  goalNotes: Partial<Record<'hydration' | 'nutrition' | 'activity' | 'care', { en: string; ar: string; he: string }>>;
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
  /**
   * Time out of the stall, the same spells as [away]: movement the stall
   * camera sees inside the stall does not count.
   */
  activity: {
    /** Share of the day's goal, 0-1; 1 when there is no goal to reach. */
    score: number;
    goalHours: number;
    sessions: {
      name: string;
      at: string;
      minutes: number;
      seconds: number;
      place: ActivityData['place'];
      location: string | null;
      clip: string | null;
    }[];
  };
  care: {
    groom: string;
    scheduled: number;
    entries: {
      task: string;
      note: string;
      at: string;
      minutes: number;
      seconds: number;
      clip: string | null;
    }[];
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
   * [until]; [clip] is it going out, [returnClip] it coming back in. A spell
   * across midnight counts from, or to, midnight, without the clip of its
   * end on the other day. [ongoing]: still out; [until] is now.
   */
  away: {
    at: string;
    until: string;
    minutes: number;
    seconds: number;
    ongoing: boolean;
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
 * A day's drinking at its full: 6 minutes, a proposed stable-management
 * target. Horses drink in short bouts (Giannone et al. 2026, Vet Q
 * 46(1):2665442), 16-21 a day of 10-52 s in stabled horses (Nyman & Dahlborn
 * 2001, Physiol Behav 73:1-8), about 5-6 min a day in all (Iowa State
 * University Extension). The app's hydration sheet cites them.
 */
export const STANDARD_DRINKING_SECONDS = 6 * 60;

/**
 * A day's eating at its least, for a stabled horse fed a ration: 5 hours.
 * Stabled horses took 5.1-6.1 h a day to eat their forage ration (Ragnarsson
 * et al. 2024, Animals 14(8):1211); on restricted rations they eat 2.4-3.8 h,
 * with free access to hay up to about 12 h (Auer et al. 2021, Animals
 * 11(3):850; Ralston 1986). The app's nutrition sheet cites them. Time with
 * the head in the feeder area drawn on the camera, so it reads true only
 * where that area covers where the horse eats its hay.
 */
export const STANDARD_EATING_SECONDS = 5 * 3600;

/**
 * The four goals before an admin sets any: the standards above, 4 hours
 * out of the stall and 5 care visits a day.
 */
export const DEFAULT_GOALS: StableGoals = {
  drinkingMinutes: STANDARD_DRINKING_SECONDS / 60,
  eatingHours: STANDARD_EATING_SECONDS / 3600,
  activeHours: 4,
  careVisits: 5,
};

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
  // Clipped to the day: a horse lying down, or out, since yesterday has been so long today.
  const within = (e: HorseEvent) => spanWithin(e, window, now);

  // Time out of the stall, as the stall camera saw it go and come back, or
  // as an admin logged it: the day's activity. Movement the stall camera
  // sees inside the stall is not activity. A spell across midnight counts
  // on each day for its part of it.
  const away = joined(
    [
      ...of(EventKind.away),
      ...of(EventKind.activity)
        .filter((e) => (e.data as unknown as ActivityData).place === 'paddock')
        .map((e): HorseEvent => ({ ...e, kind: EventKind.away })),
    ],
    now,
  )
    .filter((e) => within(e).seconds > 0)
    .sort(newestFirst);
  const outAt = (t: Date) =>
    away.some((e) => e.startedAt <= t && t < (e.endedAt ?? now));

  // A head in the waterer or feeder for less than MIN_SPELL_SECONDS is not a
  // drink or a meal, and none is seen while the horse is out of its stall.
  const lasts = (e: HorseEvent) => secondsOf(e, now) >= MIN_SPELL_SECONDS;
  const atHome = (e: HorseEvent) => !outAt(e.startedAt);
  const drinks = joined(of(EventKind.drink).filter(inDay), now)
    .filter(lasts)
    .filter(atHome)
    .sort(newestFirst);
  const feeds = joined(of(EventKind.feed).filter(inDay), now)
    .filter(lasts)
    .filter(atHome)
    .sort(newestFirst);
  const care = joined(of(EventKind.care).filter(inDay), now).sort(newestFirst);
  const postures = of(EventKind.posture).sort(
    (a, b) => a.startedAt.getTime() - b.startedAt.getTime(),
  );

  const litres = sum(drinks, (e) => (e.data as unknown as DrinkData).litres);
  const kilograms = sum(feeds, (e) => (e.data as unknown as FeedData).kilograms);
  const activeSeconds = sum(away, (e) => within(e).seconds);
  const activeHours = activeSeconds / 3600;
  const careVisits = care.length;
  const rolls = postures.filter(
    (e) => inDay(e) && (e.data as unknown as PostureData).posture === 'rolling',
  ).length;
  const lyingMinutes = sum(
    postures.filter(
      (e) => (e.data as unknown as PostureData).posture === 'lying_down',
    ),
    (e) => within(e).seconds / 60,
  );

  const eaten = targets.feedKg > 0 ? clamp01(kilograms / targets.feedKg) : 0;
  const activityScore = share(activeHours, targets.activeHours);
  // Water and feed by the time spent, against a full day's goal.
  const drinkingSeconds = sum(drinks, (e) => secondsOf(e, now));
  const eatingSeconds = sum(feeds, (e) => secondsOf(e, now));
  const eatingShare = share(eatingSeconds, targets.eatingSeconds);

  const wellness = wellnessScore({
    hydration: share(drinkingSeconds, targets.drinkingSeconds),
    nutrition: eatingShare,
    activity: activityScore,
    care: share(careVisits, targets.careVisits),
  });

  const day: HorseDayDto = {
    date: window.date,
    goalNotes: {},
    wellness: round(wellness, 3),
    hydration: {
      target: targets.waterLitres,
      targetSeconds: targets.drinkingSeconds,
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
      targetSeconds: targets.eatingSeconds,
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
      sessions: away.map((e) => {
        const d = e.data as unknown as Partial<ActivityData>;
        const { start, seconds } = within(e);
        return {
          name: d.name ?? OUTING_NAME,
          at: start.toISOString(),
          minutes: Math.round(seconds / 60),
          seconds: Math.round(seconds),
          place: 'paddock' as const,
          location: d.location ?? null,
          clip: start.getTime() === e.startedAt.getTime() ? clipOf(e) : null,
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
          seconds: Math.round(secondsOf(e, now)),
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
    away: away.map((e) => {
      const { start, end, seconds } = within(e);
      const back = !!e.endedAt && end.getTime() === e.endedAt.getTime();
      return {
        at: start.toISOString(),
        until: end.toISOString(),
        minutes: Math.round(seconds / 60),
        seconds: Math.round(seconds),
        ongoing: !e.endedAt,
        clip: start.getTime() === e.startedAt.getTime() ? clipOf(e) : null,
        returnClip: back ? ((e.data as unknown as Clipped).returnClip ?? null) : null,
      };
    }),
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
      outMinutes: Math.round(activeSeconds / 60),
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

export type VitalName = 'hydration' | 'nutrition' | 'activity' | 'care';

/**
 * How full each of the dashboard's four rings is for [day], 0-1, worked out
 * as the app works it out from the same figures; null for a vital with no
 * target set (no activity goal, no care visits planned), which it can
 * therefore not fill.
 */
export function vitalsOf(day: HorseDayDto): Record<VitalName, number | null> {
  const seconds = (items: { seconds: number }[]) => sum(items, (i) => i.seconds);
  return {
    hydration: share(seconds(day.hydration.events), day.hydration.targetSeconds),
    nutrition: share(seconds(day.nutrition.feeds), day.nutrition.targetSeconds),
    activity: day.activity.goalHours > 0 ? day.activity.score : null,
    care: day.care.scheduled > 0 ? share(day.care.entries.length, day.care.scheduled) : null,
  };
}

/** Full, as the app's rings round it: from 99.5%, they read 100%. */
export const VITAL_FULL = 0.995;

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

/**
 * How much of [whole] [part] is, 0-1; with no target to reach nothing is
 * due, so it is all done (as the app reckons it).
 */
function share(part: number, whole: number): number {
  return whole > 0 ? clamp01(part / whole) : 1;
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

/**
 * [events] of one kind, oldest first, with those that overlap or touch
 * joined into one, so the same spell counts once: seen by two cameras on
 * one stall, or logged by an admin over a detection. The joined event keeps
 * the first one's data and the first clip, and the return clip of the one
 * that ends it; it is open if any of them is.
 */
function joined(events: HorseEvent[], now: Date): HorseEvent[] {
  const end = (e: HorseEvent) => (e.endedAt ?? now).getTime();
  const out: HorseEvent[] = [];
  for (const e of [...events].sort((a, b) => a.startedAt.getTime() - b.startedAt.getTime())) {
    const last = out.at(-1);
    if (!last || e.startedAt.getTime() > end(last)) {
      out.push(e);
      continue;
    }
    const data = { ...(last.data as Prisma.JsonObject) } as Clipped;
    const next = e.data as unknown as Clipped;
    data.clip ??= next.clip;
    let endedAt = last.endedAt;
    if (last.endedAt && (!e.endedAt || e.endedAt > last.endedAt)) {
      endedAt = e.endedAt;
      if (next.returnClip) data.returnClip = next.returnClip;
      else delete data.returnClip;
    }
    if (!data.clip) delete data.clip;
    out[out.length - 1] = { ...last, endedAt, data: data as unknown as Prisma.JsonObject };
  }
  return out;
}

/** The stall camera's clip of [e], played through /me/horses/:id/recordings. */
function clipOf(e: HorseEvent): string | null {
  return (e.data as unknown as Clipped).clip ?? null;
}

function sum<T>(items: T[], value: (item: T) => number): number {
  return items.reduce((total, item) => total + (Number(value(item)) || 0), 0);
}
