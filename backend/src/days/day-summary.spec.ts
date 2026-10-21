import { EventKind, EventSource, HorseEvent, Prisma } from '@prisma/client';
import { narrate, pickMoments } from '../reports/narrative';
import { DayTargets, summariseDay, wellnessScore } from './day-summary';

const targets: DayTargets = {
  waterLitres: 40,
  feedKg: 10,
  activeHours: 4,
  careVisits: 4,
  groomName: 'Antoine L.',
};

const window = {
  date: '2026-05-01',
  start: new Date('2026-05-01T00:00:00Z'),
  end: new Date('2026-05-02T00:00:00Z'),
};
const afterTheDay = new Date('2026-05-02T06:00:00Z');

let seq = 0;
function event(
  kind: EventKind,
  start: string,
  end: string | null,
  data: object,
): HorseEvent {
  return {
    id: `e${++seq}`,
    horseId: 'h',
    stallId: null,
    kind,
    startedAt: new Date(`2026-05-01T${start}:00Z`),
    endedAt: end ? new Date(`2026-05-01T${end}:00Z`) : null,
    data: data as Prisma.JsonObject,
    confidence: null,
    source: EventSource.vision,
    externalId: null,
    createdAt: new Date(),
  };
}

describe('wellnessScore', () => {
  it('is 1 when every target is met', () => {
    expect(wellnessScore({ hydration: 1, nutrition: 1, activity: 1, care: 1 })).toBe(1);
  });

  it('is the plain average of the four', () => {
    expect(wellnessScore({ hydration: 0.09, nutrition: 0, activity: 0.19, care: 0 })).toBeCloseTo(0.07);
  });
});

describe('summariseDay', () => {
  it('totals a finished day against full targets', () => {
    const { totals, day } = summariseDay(
      [
        event(EventKind.drink, '06:00', '06:02', { litres: 20 }),
        event(EventKind.drink, '14:00', '14:02', { litres: 20 }),
        event(EventKind.feed, '07:00', '07:20', { name: 'Mash', kilograms: 10 }),
        event(EventKind.activity, '09:00', '13:00', { name: 'Roam', place: 'paddock' }),
        ...['08:00', '11:00', '15:00', '18:00'].map((t) =>
          event(EventKind.care, t, t.replace(':00', ':15'), { task: 'Groom', note: '' }),
        ),
      ],
      targets,
      window,
      afterTheDay,
    );
    expect(totals).toMatchObject({ litres: 40, kilograms: 10, eaten: 1, activeHours: 4, careVisits: 4, wellness: 1 });
    expect(day.hydration.events[0].at).toBe('2026-05-01T14:00:00.000Z');
    expect(day.care.groom).toBe('Antoine L.');
  });

  it('measures a running day against the full-day targets, as the app shows them', () => {
    const sixAm = new Date('2026-05-01T06:00:00Z');
    const { totals } = summariseDay(
      [
        event(EventKind.drink, '05:00', '05:02', { litres: 10 }),
        event(EventKind.feed, '05:10', '05:20', { name: 'Mash', kilograms: 2.5 }),
        event(EventKind.activity, '04:00', '05:00', { name: 'Walk', place: 'stall' }),
        event(EventKind.care, '05:30', '05:40', { task: 'Muck-out', note: '' }),
      ],
      targets,
      window,
      sixAm,
    );
    // A quarter of each target: the tiles read 25%, and so does the score.
    expect(totals.wellness).toBe(0.25);
  });

  it('counts time out of the stall as activity outside it', () => {
    const { totals, day } = summariseDay(
      [
        event(EventKind.activity, '06:00', '06:30', { name: 'Stall Movement', place: 'stall' }),
        event(EventKind.away, '09:00', '11:00', {
          clip: 'stall-1-1-away.mp4',
          returnClip: 'stall-1-1-away-returnClip.mp4',
        }),
      ],
      targets,
      window,
      afterTheDay,
    );
    expect(totals.activeHours).toBe(2.5);
    expect(day.activity.score).toBe(0.625);
    expect(day.activity.sessions[0]).toMatchObject({
      name: 'Out of the Stall',
      place: 'paddock',
      minutes: 120,
      clip: 'stall-1-1-away.mp4',
    });
    expect(day.away).toEqual([
      expect.objectContaining({
        minutes: 120,
        clip: 'stall-1-1-away.mp4',
        returnClip: 'stall-1-1-away-returnClip.mp4',
      }),
    ]);
  });

  it('alerts while the horse has been lying down too long, and only then', () => {
    const lying = event(EventKind.posture, '01:00', null, { posture: 'lying_down' });
    const at = (hhmm: string) => new Date(`2026-05-01T${hhmm}:00Z`);
    const alerts = (now: Date, events = [lying]) =>
      summariseDay(events, targets, window, now, 180).day.alerts;

    expect(alerts(at('03:59'))).toEqual([]);
    expect(alerts(at('04:00'))).toEqual([
      { kind: 'long_lie', since: '2026-05-01T01:00:00.000Z', minutes: 180 },
    ]);
    // Up again: nothing to alert about.
    const standing = event(EventKind.posture, '04:30', null, { posture: 'standing' });
    expect(alerts(at('05:00'), [{ ...lying, endedAt: at('04:30') }, standing])).toEqual([]);
    // A finished day raises nothing, whatever it ended in.
    expect(alerts(afterTheDay)).toEqual([]);
  });
});

describe('narrative', () => {
  const base = { litres: 40, kilograms: 10, eaten: 1, activeHours: 4, careVisits: 4, rolls: 0, lyingMinutes: 0, wellness: 0.95 };

  it('flags a worrying day before praising a good one', () => {
    expect(narrate({ ...base, rolls: 3 }, targets).title).toBe('Restless & Rolling');
    expect(narrate({ ...base, litres: 10 }, targets).title).toBe('Light on Water');
    expect(narrate(base, targets).title).toBe('Vibrant & Calm');
    // The app shows a stock narrative in the member's language by its key.
    expect(narrate({ ...base, rolls: 3 }, targets).narrative).toBe('restless');
    expect(narrate(base, targets).narrative).toBe('vibrant');
  });

  it('keeps the three biggest moments, in time order', () => {
    const moments = pickMoments([
      event(EventKind.feed, '07:00', '07:20', { name: 'Mash', kilograms: 3 }),
      event(EventKind.activity, '09:00', '11:30', { name: 'Free Roam', place: 'paddock', location: 'Meadow Paddock' }),
      event(EventKind.posture, '13:00', '13:05', { posture: 'rolling' }),
      event(EventKind.posture, '20:00', '23:00', { posture: 'lying_down' }),
      event(EventKind.care, '06:00', '06:05', { task: 'Quick check', note: '' }),
    ]);
    expect(moments.map((m) => m.title)).toEqual(['Free Roam', 'Roll in the Straw', 'Long Lie-Down']);
    expect(moments[0].place).toBe('Meadow Paddock');
  });
});
