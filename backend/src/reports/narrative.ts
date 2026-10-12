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
  | 'restless'
  | 'light_on_water'
  | 'off_feed'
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

/**
 * Names the day from its figures. Anything worth a second look comes first,
 * so a restless day is never headed "Vibrant & Calm" just because the horse
 * also drank well.
 */
export function narrate(totals: DayTotals, targets: DayTargets): Narrative {
  const water = share(totals.litres, targets.waterLitres);
  const active = share(totals.activeHours, targets.activeHours);

  if (totals.rolls >= 3) {
    return {
      narrative: 'restless',
      title: 'Restless & Rolling',
      mood: 'restless, with more rolling than usual',
    };
  }
  if (water < 0.6) {
    return {
      narrative: 'light_on_water',
      title: 'Light on Water',
      mood: 'a little light on water',
    };
  }
  if (totals.eaten < 0.6) {
    return {
      narrative: 'off_feed',
      title: 'Off the Feed',
      mood: 'picky at the manger',
    };
  }
  if (active >= 1.25) {
    return {
      narrative: 'high_energy',
      title: 'Canter & High Energy',
      mood: 'full of running and eager on the move',
    };
  }
  if (active < 0.5 && totals.lyingMinutes >= 120) {
    return {
      narrative: 'deep_rest',
      title: 'Deep Rest & Cadence',
      mood: 'deeply rested and quiet in the box',
    };
  }
  if (totals.wellness >= 0.9) {
    return {
      narrative: 'vibrant',
      title: 'Vibrant & Calm',
      mood: 'vibrant, calm, and in peak form',
    };
  }
  if (totals.wellness >= 0.75) {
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

function share(actual: number, target: number): number {
  return target > 0 ? actual / target : 1;
}
