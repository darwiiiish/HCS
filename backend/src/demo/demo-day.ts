import { EventKind, EventSource } from '@prisma/client';
import { DateTime } from 'luxon';
import { ClubDay } from '../core/club-clock';
import { EventRow } from '../events/posture-chain';

/** What every demo event's externalId starts with. */
export const DEMO_PREFIX = 'demo-';

/**
 * A believable day in a stabled horse's life, for a demo member (App Review,
 * Play review, sales): the same kinds of events the stall camera's pipeline
 * posts, at the times a well-run stable keeps, varied a little from day to
 * day so the folio does not read as one day copied. The same horse and day
 * always give the same events, with the same externalIds, so writing them
 * again is harmless. Postures are open, as the pipeline sends them: each one
 * is closed by the next (chainPostures).
 */
export function demoDay(horseId: string, stallId: string | null, day: ClubDay, zone: string): EventRow[] {
  const random = seeded(`${horseId}:${day.date}`);
  const midnight = DateTime.fromISO(day.date, { zone }).startOf('day');
  /** [hour] (decimal, club time), moved by up to [spread] minutes either way. */
  const at = (hour: number, spread = 0) =>
    midnight.plus({ minutes: Math.round(hour * 60 + (random() * 2 - 1) * spread) });
  const between = (low: number, high: number) => low + random() * (high - low);

  const rows: EventRow[] = [];
  const add = (
    kind: EventKind,
    start: DateTime,
    end: DateTime | null,
    data: Record<string, string | number>,
  ) => {
    rows.push({
      horseId,
      stallId,
      kind,
      startedAt: start.toJSDate(),
      endedAt: end?.toJSDate() ?? null,
      data,
      confidence: 0.9,
      source: EventSource.vision,
      externalId: `${DEMO_PREFIX}${horseId}-${day.date}-${rows.length}`,
    });
  };
  const spell = (
    kind: EventKind,
    start: DateTime,
    minutes: number,
    data: Record<string, string | number>,
  ) => add(kind, start, start.plus({ seconds: Math.round(minutes * 60) }), data);

  // Night: up after the last lie-down of yesterday, two rests, then the day.
  add(EventKind.posture, at(0.8, 20), null, { posture: 'standing' });
  const firstRest = at(1.6, 25);
  add(EventKind.posture, firstRest, null, { posture: 'lying_down' });
  add(EventKind.posture, firstRest.plus({ minutes: between(55, 85) }), null, { posture: 'standing' });
  const secondRest = at(3.9, 20);
  add(EventKind.posture, secondRest, null, { posture: 'lying_down' });
  add(EventKind.posture, secondRest.plus({ minutes: between(40, 65) }), null, { posture: 'standing' });

  // Care: the groom's rounds. Most days all five, now and then four.
  const visits: [number, string, string, number][] = [
    [6.0, 'Morning check', 'Legs, eyes and appetite checked', 8],
    [8.2, 'Grooming', 'Brushed down and hooves picked out', 25],
    [13.6, 'Stall cleaning', 'Bedding refreshed', 15],
    [17.2, 'Rug change', 'Evening rug on', 6],
    [21.4, 'Evening check', 'Settled for the night', 6],
  ];
  const skipped = random() < 0.25 ? 3 : -1;
  for (const [i, [hour, task, note, minutes]] of visits.entries()) {
    if (i === skipped) continue;
    spell(EventKind.care, at(hour, 10), minutes + between(-2, 4), { task, note });
  }

  // Meals at the feeder: hay morning, afternoon and night, grain at noon.
  const meals: [number, string, number, number][] = [
    [6.3, 'Morning hay', 80, 2.5],
    [12.9, 'Grain', 25, 1.5],
    [17.6, 'Afternoon hay', 95, 3.0],
    [20.4, 'Night hay', 80, 2.5],
  ];
  for (const [hour, name, minutes, kilograms] of meals) {
    const scale = between(0.88, 1.12);
    spell(EventKind.feed, at(hour, 8), minutes * scale, {
      name,
      kilograms: Math.round(kilograms * scale * 10) / 10,
    });
  }

  // Out: the morning in the paddock, back in before the grain, which is fed
  // in the stall. How long varies, so the folio's days are not all named
  // alike (narrate): about half are a long morning out with an afternoon
  // walk ("Long Day Outside"), a third a shorter one ("Settled & Steady"),
  // the rest a short turnout ("Deep Rest & Cadence").
  const kind = random();
  const outing = kind < 0.5 ? 'long' : kind < 0.85 ? 'steady' : 'short';
  const paddock = at(outing === 'long' ? 8.6 : outing === 'steady' ? 9.4 : 10.2, 8);
  const paddockEnd = midnight.plus({ hours: 12, minutes: Math.round(between(0, 8)) });
  add(EventKind.activity, paddock, paddockEnd, {
    name: 'Paddock Time',
    place: 'paddock',
    location: 'Meadow Paddock',
    quality: Math.round(between(0.75, 0.95) * 100) / 100,
  });
  if (outing === 'long' && random() < 0.8) {
    spell(EventKind.activity, at(15.5, 15), between(25, 40), {
      name: 'Hand Walk',
      place: 'paddock',
      location: 'Walking Track',
      quality: Math.round(between(0.7, 0.9) * 100) / 100,
    });
  }
  // A roll in the shavings after coming in, most days.
  if (random() < 0.7) {
    const roll = paddockEnd.plus({ minutes: Math.round(between(35, 50)) });
    add(EventKind.posture, roll, null, { posture: 'rolling' });
    add(EventKind.posture, roll.plus({ minutes: 2 }), null, { posture: 'standing' });
  }
  // An afternoon doze, lying down, now and then.
  if (random() < 0.5) {
    const doze = at(14.3, 15);
    add(EventKind.posture, doze, null, { posture: 'lying_down' });
    add(EventKind.posture, doze.plus({ minutes: between(20, 35) }), null, { posture: 'standing' });
  }
  // Down for the night; tomorrow's first standing closes it.
  add(EventKind.posture, at(22.8, 20), null, { posture: 'lying_down' });

  // Drinks: a dozen or so short visits to the waterer while in the stall,
  // about seven minutes in all.
  const drinkHours = [1.2, 5.2, 6.9, 7.8, 12.6, 13.5, 14.9, 16.4, 17.0, 19.3, 20.1, 21.9, 23.4];
  for (const hour of drinkHours) {
    if (random() < 0.1) continue;
    const seconds = between(28, 45);
    spell(EventKind.drink, at(hour, 12), seconds / 60, {
      litres: Math.round(seconds * 0.08 * 10) / 10,
    });
  }

  return rows;
}

/** The part of [rows] the camera would have posted by [now]. */
export function happenedBy(rows: EventRow[], now: Date): EventRow[] {
  return rows.filter((row) => (row.endedAt ? new Date(row.endedAt) : row.startedAt) <= now);
}

/** A small deterministic random source (mulberry32), seeded by [key]. */
function seeded(key: string): () => number {
  let state = 0;
  for (let i = 0; i < key.length; i++) state = (Math.imul(state, 31) + key.charCodeAt(i)) | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
