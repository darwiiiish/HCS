import { EventKind, HorseEvent } from '@prisma/client';
import {
  ActivityData,
  CareData,
  FeedData,
  PostureData,
} from '../days/event-data';
import { DayTargets, DayTotals } from '../days/day-summary';

/** A clip the folio keeps from the day. */
export interface ReportMoment {
  at: string;
  place: string;
  title: string;
}

/**
 * Which stock narrative a day was given. The app shows a report carrying one
 * in the member's language, from its own translations of these.
 */
export type NarrativeKey =
  | 'unseen'
  | 'restless'
  | 'light_on_water'
  | 'off_feed'
  | 'no_care'
  | 'long_outing'
  | 'high_energy'
  | 'deep_rest'
  | 'vibrant'
  | 'settled'
  | 'quiet';

export interface Narrative {
  narrative: NarrativeKey;
  /** The name the folio gives the day, e.g. "Vibrant & Calm". */
  title: string;
  /** Finishes "<horse> was … today". */
  mood: string;
}

/** What is usual for a horse: its daily average over its recent days. */
export interface Normal {
  drinkingSeconds: number;
  eatingSeconds: number;
}

/** How many recent days make a horse's normal, and how few will do. */
export const NORMAL_DAYS = 7;
const NORMAL_MIN_DAYS = 3;

/**
 * The horse's normal from its recent days' figures, counting only days the
 * cameras saw it drink or eat; null with fewer than NORMAL_MIN_DAYS of them.
 */
export function normalOf(
  days: { drinks: number; meals: number; drinkingSeconds: number; eatingSeconds: number }[],
): Normal | null {
  const seen = days.filter((d) => d.drinks + d.meals > 0).slice(0, NORMAL_DAYS);
  if (seen.length < NORMAL_MIN_DAYS) return null;
  const mean = (value: (d: (typeof seen)[number]) => number) =>
    seen.reduce((sum, d) => sum + value(d), 0) / seen.length;
  return {
    drinkingSeconds: mean((d) => d.drinkingSeconds),
    eatingSeconds: mean((d) => d.eatingSeconds),
  };
}

/**
 * Names the day from what the report shows: time at the waterer and the
 * feeder against the horse's own [normal], groom visits, time out of the
 * stall and movement against its goal, rest and rolling. Anything worth a
 * second look comes first, so a day without a groom visit is never headed
 * for how much the horse moved.
 *
 * [share] is how much of the day has gone (1 for a finished day), so a day
 * still running is only expected to be that far along. [watched] says
 * whether the stall's camera has a waterer and a feeder drawn on it: without
 * one, it cannot see the horse drink or eat, and says nothing about it.
 */
export function narrate(
  totals: DayTotals,
  targets: DayTargets,
  {
    normal,
    share,
    watched = { water: true, feed: true },
  }: { normal: Normal | null; share: number; watched?: { water: boolean; feed: boolean } },
): Narrative {
  // Half the day gone and nothing seen at all: the camera, not the horse.
  if (totals.sightings === 0 && share >= 0.5) {
    return { narrative: 'unseen', title: 'Out of Sight', mood: "out of the stall camera's sight" };
  }
  if (totals.rolls >= 3) {
    return {
      narrative: 'restless',
      title: 'Restless & Rolling',
      mood: 'restless, with more rolling than usual',
    };
  }
  // Well under its normal so far, where a minute or more was due; with no
  // normal yet, only a day without any drink or meal by midday counts.
  const under = (seen: boolean, actual: number, usual: number | undefined, count: number) =>
    !seen
      ? false
      : usual === undefined
        ? count === 0 && share >= 0.5
        : usual * share >= 60 && actual < 0.6 * usual * share;
  if (under(watched.water, totals.drinkingSeconds, normal?.drinkingSeconds, totals.drinks)) {
    return {
      narrative: 'light_on_water',
      title: 'Light on Water',
      mood: 'a little light on water',
    };
  }
  if (under(watched.feed, totals.eatingSeconds, normal?.eatingSeconds, totals.meals)) {
    return {
      narrative: 'off_feed',
      title: 'Off the Feed',
      mood: 'picky at the manger',
    };
  }
  // Visits are due, and by half the day none has come.
  if (totals.careVisits === 0 && targets.careVisits > 0 && share >= 0.5) {
    return { narrative: 'no_care', title: 'No Groom Visit', mood: 'without a groom visit' };
  }
  // Three hours or more out, most of the day's movement: outside, not running.
  if (totals.outMinutes >= 180 && totals.outMinutes >= totals.activeHours * 30) {
    return {
      narrative: 'long_outing',
      title: 'Long Day Outside',
      mood: 'out of the stall for much of the day',
    };
  }
  const goal = targets.activeHours * share;
  const active = goal > 0 ? totals.activeHours / goal : 1;
  if (active >= 1.25 && totals.activeHours >= 1) {
    return { narrative: 'high_energy', title: 'Active Day', mood: 'active and on the move' };
  }
  if (active < 0.5 && totals.lyingMinutes >= 120) {
    return {
      narrative: 'deep_rest',
      title: 'Deep Rest & Cadence',
      mood: 'deeply rested and quiet in the box',
    };
  }
  // Water and feed at least about normal (or no normal to fall short of).
  const near = (actual: number, usual: number | undefined) =>
    usual === undefined || usual * share < 60 || actual >= 0.9 * usual * share;
  const fed = near(totals.drinkingSeconds, normal?.drinkingSeconds) && near(totals.eatingSeconds, normal?.eatingSeconds);
  if (fed && active >= 0.8) {
    return {
      narrative: 'vibrant',
      title: 'Vibrant & Calm',
      mood: 'vibrant, calm, and in peak form',
    };
  }
  if (active >= 0.5) {
    return {
      narrative: 'settled',
      title: 'Settled & Steady',
      mood: 'settled, steady and content',
    };
  }
  return {
    narrative: 'quiet',
    title: 'A Quieter Day',
    mood: 'quieter than usual',
  };
}

const MAX_MOMENTS = 3;

/**
 * Up to three highlights of the day, earliest first: the longest outings,
 * a long lie-down, any rolling, the biggest feed and the longest groom.
 */
export function pickMoments(events: HorseEvent[]): ReportMoment[] {
  const candidates: (ReportMoment & { weight: number })[] = [];
  const minutes = (e: HorseEvent) =>
    e.endedAt ? (e.endedAt.getTime() - e.startedAt.getTime()) / 60000 : 0;
  const at = (e: HorseEvent) => e.startedAt.toISOString();

  for (const e of events) {
    switch (e.kind) {
      case EventKind.activity: {
        const d = e.data as unknown as ActivityData;
        if (minutes(e) < 30) break;
        candidates.push({
          at: at(e),
          place: d.location ?? (d.place === 'paddock' ? 'Paddock' : 'Smart Stable'),
          title: d.name,
          weight: 100 + minutes(e),
        });
        break;
      }
      case EventKind.posture: {
        const posture = (e.data as unknown as PostureData).posture;
        if (posture === 'rolling') {
          candidates.push({
            at: at(e),
            place: 'Smart Stable',
            title: 'Roll in the Straw',
            weight: 150,
          });
        } else if (posture === 'lying_down' && minutes(e) >= 60) {
          candidates.push({
            at: at(e),
            place: 'Smart Stable',
            title: 'Long Lie-Down',
            weight: 80 + minutes(e) / 2,
          });
        }
        break;
      }
      case EventKind.feed: {
        const d = e.data as unknown as FeedData;
        candidates.push({
          at: at(e),
          place: 'Smart Stable',
          title: d.name,
          weight: 40 + d.kilograms * 5,
        });
        break;
      }
      case EventKind.care: {
        const d = e.data as unknown as CareData;
        if (minutes(e) < 15) break;
        candidates.push({
          at: at(e),
          place: 'Grooming Bay',
          title: d.task,
          weight: 30 + minutes(e),
        });
        break;
      }
      case EventKind.drink:
      case EventKind.away:
        break;
    }
  }

  return candidates
    .sort((a, b) => b.weight - a.weight)
    .slice(0, MAX_MOMENTS)
    .sort((a, b) => a.at.localeCompare(b.at))
    .map(({ at, place, title }) => ({ at, place, title }));
}
