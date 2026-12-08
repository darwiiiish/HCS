import { EventKind, HorseEvent, Prisma } from '@prisma/client';
import { DateTime } from 'luxon';
import { DEFAULT_GOALS, summariseDay, targetsOf } from '../days/day-summary';
import { EventRow } from '../events/posture-chain';
import { draftReport } from '../reports/report-draft';
import { demoDay, DEMO_PREFIX, happenedBy } from './demo-day';

const zone = 'Africa/Cairo';
const dayOf = (date: string) => {
  const start = DateTime.fromISO(date, { zone }).startOf('day');
  return { date, start: start.toJSDate(), end: start.plus({ days: 1 }).toJSDate() };
};
const targets = targetsOf(
  {
    dailyWaterTargetL: new Prisma.Decimal(38.5),
    dailyFeedKg: new Prisma.Decimal(9.5),
    drinkingGoalMin: null,
    eatingGoalH: null,
    dailyActiveGoalH: null,
    dailyCareScheduled: null,
    groomName: 'Sara',
  } as never,
  DEFAULT_GOALS,
);

/** [rows] as stored: each posture closed by the next, as chainPostures does. */
function stored(rows: EventRow[]): HorseEvent[] {
  const events = rows.map((row, i) => ({
    ...row,
    id: `e${i}`,
    stallId: row.stallId ?? null,
    endedAt: row.endedAt ? new Date(row.endedAt) : null,
    data: row.data as Prisma.JsonObject,
    confidence: null,
    externalId: row.externalId ?? null,
    createdAt: new Date(),
  })) as HorseEvent[];
  const postures = events
    .filter((e) => e.kind === EventKind.posture)
    .sort((a, b) => a.startedAt.getTime() - b.startedAt.getTime());
  postures.forEach((p, i) => (p.endedAt = postures[i + 1]?.startedAt ?? null));
  return events.sort((a, b) => a.startedAt.getTime() - b.startedAt.getTime());
}

describe('demoDay', () => {
  it('gives the same events for the same horse and day, and others on other days', () => {
    const a = demoDay('h1', null, dayOf('2026-12-01'), zone);
    expect(demoDay('h1', null, dayOf('2026-12-01'), zone)).toEqual(a);
    expect(demoDay('h1', null, dayOf('2026-12-02'), zone)).not.toEqual(a);
    expect(new Set(a.map((r) => r.externalId)).size).toBe(a.length);
    expect(a.every((r) => r.externalId!.startsWith(DEMO_PREFIX))).toBe(true);
  });

  it('keeps every event inside its day', () => {
    for (const date of ['2026-12-01', '2026-03-29', '2026-10-30']) {
      const day = dayOf(date);
      for (const row of demoDay('h1', null, day, zone)) {
        expect(row.startedAt >= day.start && row.startedAt < day.end).toBe(true);
      }
    }
  });

  it('reads as a good, full day on the dashboard and in the report', () => {
    for (const date of ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05']) {
      const day = dayOf(date);
      const events = stored(demoDay('horse-x', null, day, zone));
      const { totals } = summariseDay(events, targets, day, day.end);
      expect(totals.drinks).toBeGreaterThanOrEqual(8);
      expect(totals.drinkingSeconds).toBeGreaterThan(4 * 60);
      expect(totals.meals).toBe(4);
      expect(totals.eatingSeconds).toBeGreaterThan(4 * 3600);
      expect(totals.activeHours).toBeGreaterThan(1.4);
      expect(totals.careVisits).toBeGreaterThanOrEqual(4);
      expect(totals.wellness).toBeGreaterThan(0.75);

      const report = draftReport(day, events, targets, null, { water: true, feed: true }, day.end);
      expect(report.title).toBeTruthy();
      expect((report.moments as unknown[]).length).toBeGreaterThan(0);
    }
  });

  it('names two weeks of days in more than one way, all of them good', () => {
    const titles = new Set<string>();
    for (let i = 1; i <= 14; i++) {
      const day = dayOf(`2026-11-${String(i).padStart(2, '0')}`);
      const events = stored(demoDay('horse-x', null, day, zone));
      const report = draftReport(day, events, targets, null, { water: true, feed: true }, day.end);
      titles.add(report.title);
    }
    expect(titles.size).toBeGreaterThanOrEqual(2);
    for (const title of titles) {
      expect(['Long Day Outside', 'Settled & Steady', 'Deep Rest & Cadence']).toContain(title);
    }
  });

  it('lets only what has happened by now through', () => {
    const day = dayOf('2026-12-01');
    const noon = DateTime.fromISO('2026-12-01T12:00', { zone }).toJSDate();
    const due = happenedBy(demoDay('h1', null, day, zone), noon);
    expect(due.length).toBeGreaterThan(0);
    expect(due.every((r) => (r.endedAt ? new Date(r.endedAt) : r.startedAt) <= noon)).toBe(true);
    expect(due.some((r) => r.kind === EventKind.feed && r.startedAt > noon)).toBe(false);
  });
});
