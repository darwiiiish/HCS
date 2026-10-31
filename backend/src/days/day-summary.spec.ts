import { EventKind, EventSource, HorseEvent, Prisma } from '@prisma/client';
import { narrate, normalOf, pickMoments } from '../reports/narrative';
import { DayTargets, summariseDay, targetsOf, VITAL_FULL, vitalsOf, wellnessScore } from './day-summary';

const targets: DayTargets = {
  waterLitres: 40,
  feedKg: 10,
  drinkingSeconds: 6 * 60,
  eatingSeconds: 5 * 3600,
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

describe('vitalsOf', () => {
  it('fills each ring as the app does, and has none for a vital with no target', () => {
    const { day } = summariseDay(
      [
        event(EventKind.drink, '06:00', '06:03', {}),
        event(EventKind.drink, '14:00', '14:03', {}),
        event(EventKind.feed, '07:00', '09:30', { name: 'Hay' }),
        event(EventKind.activity, '10:00', '11:00', { name: 'Roam', place: 'paddock' }),
      ],
      { ...targets, careVisits: 0 },
      window,
      afterTheDay,
    );
    const vitals = vitalsOf(day);
    expect(vitals).toEqual({ hydration: 1, nutrition: 0.5, activity: 0.25, care: null });
    expect(vitals.hydration! >= VITAL_FULL).toBe(true);
  });

  it('reads a ring at 99.5% as full, as the app rounds it to 100%', () => {
    expect(Math.round(VITAL_FULL * 100)).toBe(100);
    expect(Math.round((VITAL_FULL - 0.001) * 100)).toBe(99);
  });
});

describe('summariseDay', () => {
  it('totals a finished day against full targets', () => {
    const { totals, day } = summariseDay(
      [
        event(EventKind.drink, '06:00', '06:03', { litres: 20 }),
        event(EventKind.drink, '14:00', '14:03', { litres: 20 }),
        event(EventKind.feed, '07:00', '12:00', { name: 'Hay', kilograms: 10 }),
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
    // Two 3-minute drinks and five hours at the hay: a full day of each.
    expect(totals).toMatchObject({ drinkingSeconds: 360, drinks: 2, eatingSeconds: 18000, meals: 1 });
    expect(day.hydration.events[0].at).toBe('2026-05-01T14:00:00.000Z');
    expect(day.care.groom).toBe('Antoine L.');
  });

  it('measures a running day against the full-day targets, as the app shows them', () => {
    const sixAm = new Date('2026-05-01T06:00:00Z');
    const { totals } = summariseDay(
      [
        // 90 s of the day's 6 minutes, 75 of its 300 at the hay.
        { ...event(EventKind.drink, '05:00', null, { litres: 10 }), endedAt: new Date('2026-05-01T05:01:30Z') },
        event(EventKind.feed, '04:45', '06:00', { name: 'Hay', kilograms: 2.5 }),
        event(EventKind.activity, '03:00', '04:00', { name: 'Walk', place: 'paddock' }),
        event(EventKind.care, '05:30', '05:40', { task: 'Muck-out', note: '' }),
      ],
      targets,
      window,
      sixAm,
    );
    // A quarter of each target: the tiles read 25%, and so does the score.
    expect(totals.wellness).toBe(0.25);
  });

  it('counts only time out of the stall as activity, never movement inside it', () => {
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
    expect(totals.activeHours).toBe(2);
    expect(day.activity.score).toBe(0.5);
    expect(day.activity.sessions).toEqual([
      expect.objectContaining({
        name: 'Out of the Stall',
        place: 'paddock',
        minutes: 120,
        seconds: 7200,
        clip: 'stall-1-1-away.mp4',
      }),
    ]);
    expect(day.away).toEqual([
      expect.objectContaining({
        minutes: 120,
        seconds: 7200,
        ongoing: false,
        clip: 'stall-1-1-away.mp4',
        returnClip: 'stall-1-1-away-returnClip.mp4',
      }),
    ]);
  });

  it('reads no active time on a day the horse only moved about its stall', () => {
    const { totals, day } = summariseDay(
      [event(EventKind.activity, '06:00', '06:18', { name: 'Stall Movement', place: 'stall' })],
      targets,
      window,
      afterTheDay,
    );
    expect(totals.activeHours).toBe(0);
    expect(day.activity).toMatchObject({ score: 0, sessions: [] });
    expect(day.away).toEqual([]);
  });

  it('lists paddock time logged by hand as an outing, once where it overlaps a detected one', () => {
    const { totals, day } = summariseDay(
      [
        event(EventKind.away, '09:00', '10:00', { clip: 'out.mp4', returnClip: 'in1.mp4' }),
        event(EventKind.activity, '09:30', '11:00', { name: 'Lunge', place: 'paddock' }),
        event(EventKind.activity, '14:00', '15:00', { name: 'Hack', place: 'paddock', location: 'Trail' }),
      ],
      targets,
      window,
      afterTheDay,
    );
    // 09:00-11:00 and 14:00-15:00: three hours, not three and a half.
    expect(totals.activeHours).toBe(3);
    expect(day.away.map((a) => [a.at.slice(11, 16), a.until.slice(11, 16), a.clip, a.returnClip])).toEqual([
      ['14:00', '15:00', null, null],
      ['09:00', '11:00', 'out.mp4', null],
    ]);
    expect(day.activity.sessions.map((s) => [s.name, s.location, s.minutes])).toEqual([
      ['Hack', 'Trail', 60],
      ['Out of the Stall', null, 120],
    ]);
  });

  it('splits a spell out across midnight between the two days', () => {
    const night = {
      ...event(EventKind.away, '22:00', null, { clip: 'left.mp4', returnClip: 'back.mp4' }),
      endedAt: new Date('2026-05-02T06:00:00Z'),
    };
    const first = summariseDay([night], targets, window, afterTheDay);
    expect(first.totals.activeHours).toBe(2);
    expect(first.day.away).toEqual([
      expect.objectContaining({
        at: '2026-05-01T22:00:00.000Z',
        until: '2026-05-02T00:00:00.000Z',
        minutes: 120,
        clip: 'left.mp4',
        returnClip: null,
      }),
    ]);
    // The timeline does not bring it back in at midnight.
    expect(first.day.timeline.map((t) => t.kind)).toEqual(['out']);

    const next = {
      date: '2026-05-02',
      start: new Date('2026-05-02T00:00:00Z'),
      end: new Date('2026-05-03T00:00:00Z'),
    };
    const second = summariseDay([night], targets, next, new Date('2026-05-03T06:00:00Z'));
    expect(second.totals.activeHours).toBe(6);
    expect(second.day.away).toEqual([
      expect.objectContaining({
        at: '2026-05-02T00:00:00.000Z',
        until: '2026-05-02T06:00:00.000Z',
        clip: null,
        returnClip: 'back.mp4',
      }),
    ]);
  });

  it('counts a spell out still going on up to now', () => {
    const { totals, day } = summariseDay(
      [
        event(EventKind.posture, '06:00', null, { posture: 'standing' }),
        event(EventKind.away, '08:00', null, {}),
      ],
      targets,
      window,
      new Date('2026-05-01T09:30:00Z'),
    );
    expect(totals.activeHours).toBe(1.5);
    expect(day.away).toEqual([
      expect.objectContaining({ until: '2026-05-01T09:30:00.000Z', minutes: 90, ongoing: true }),
    ]);
    expect(day.timeline.at(-1)).toMatchObject({ kind: 'out', seconds: null });
  });

  it('counts a spell seen by two cameras once, in every vital', () => {
    const twice = (kind: EventKind, from: string, to: string, data: object, other: string, otherTo: string) => [
      event(kind, from, to, data),
      event(kind, other, otherTo, data),
    ];
    const { totals, day } = summariseDay(
      [
        ...twice(EventKind.drink, '06:00', '06:02', { litres: 2, clip: 'd.mp4' }, '06:00', '06:03'),
        ...twice(EventKind.feed, '07:00', '07:30', { name: 'Hay', kilograms: 1 }, '07:10', '07:40'),
        ...twice(EventKind.care, '08:00', '08:20', { task: 'Stall visit', note: '' }, '08:05', '08:20'),
        ...twice(EventKind.away, '10:00', '11:00', {}, '10:00', '11:00'),
      ],
      targets,
      window,
      afterTheDay,
    );
    expect(day.hydration.events).toEqual([expect.objectContaining({ seconds: 180, clip: 'd.mp4' })]);
    expect(totals).toMatchObject({ drinkingSeconds: 180, eatingSeconds: 40 * 60, careVisits: 1, activeHours: 1 });
    expect(day.care.entries[0]).toMatchObject({ minutes: 20, seconds: 1200 });
  });

  it('counts no drink or meal while the horse is out of its stall', () => {
    const { totals } = summariseDay(
      [
        event(EventKind.away, '09:00', '10:00', {}),
        event(EventKind.drink, '09:20', '09:25', { litres: 2 }),
        event(EventKind.feed, '09:30', '09:40', { name: 'Hay', kilograms: 1 }),
        event(EventKind.drink, '10:05', '10:06', { litres: 1 }),
      ],
      targets,
      window,
      afterTheDay,
    );
    expect(totals).toMatchObject({ drinks: 1, drinkingSeconds: 60, meals: 0, eatingSeconds: 0 });
  });

  it('reads a vital with nothing due as done, not as missed', () => {
    const none = { ...targets, activeHours: 0, careVisits: 0 };
    const { day } = summariseDay([], none, window, afterTheDay);
    expect(day.activity.score).toBe(1);
    // Water and feed still to do; movement and care, nothing asked.
    expect(day.wellness).toBe(0.5);
  });

  it('starts the day afresh: a posture carried over counts from midnight', () => {
    const carried = {
      ...event(EventKind.posture, '00:00', '05:34', { posture: 'standing' }),
      startedAt: new Date('2026-04-26T05:20:00Z'), // five days before
    };
    const { day, totals } = summariseDay(
      [carried, event(EventKind.posture, '05:34', null, { posture: 'lying_down' })],
      targets,
      window,
      new Date('2026-05-01T06:00:00Z'),
    );
    expect(day.behaviour[0]).toMatchObject({ at: '2026-05-01T00:00:00.000Z', minutes: 334 });
    expect(day.timeline[0]).toMatchObject({ kind: 'standing', at: '2026-05-01T00:00:00.000Z', seconds: 334 * 60 });
    expect(totals.lyingMinutes).toBe(26);
  });

  it('lays the day out one thing at a time: out, drinking, eating, else the posture', () => {
    const { day } = summariseDay(
      [
        event(EventKind.posture, '06:00', '12:00', { posture: 'standing', clip: 'p1.mp4' }),
        event(EventKind.drink, '07:00', '07:02', { litres: 4, clip: 'd1.mp4' }),
        event(EventKind.feed, '08:00', '08:20', { name: 'Hay', kilograms: 2 }),
        event(EventKind.away, '09:00', '10:00', { clip: 'a1.mp4' }),
        event(EventKind.posture, '12:00', null, { posture: 'lying_down' }),
      ],
      targets,
      window,
      new Date('2026-05-01T13:00:00Z'),
    );
    expect(day.timeline.map((t) => [t.kind, t.at.slice(11, 16), t.seconds, t.clip])).toEqual([
      ['standing', '06:00', 3600, 'p1.mp4'],
      ['drinking', '07:00', 120, 'd1.mp4'],
      ['standing', '07:02', 3480, null],
      ['eating', '08:00', 1200, null],
      ['standing', '08:20', 2400, null],
      ['out', '09:00', 3600, 'a1.mp4'],
      ['in', '10:00', 0, null],
      ['standing', '10:00', 7200, null],
      ['lying_down', '12:00', null, null], // still lying down: now
    ]);
  });

  it('counts a drink or a meal only from 30 seconds, and folds flickers away', () => {
    const at = (t: string) => new Date(`2026-05-01T${t}Z`);
    const spell = (kind: EventKind, from: string, to: string | null, data: object) => ({
      ...event(kind, '00:00', null, data),
      startedAt: at(from),
      endedAt: to ? at(to) : null,
    });
    const { day } = summariseDay(
      [
        spell(EventKind.posture, '06:00:00', '07:00:00', { posture: 'standing' }),
        spell(EventKind.drink, '06:10:00', '06:10:20', { litres: 1 }), // 20 s: not a drink
        spell(EventKind.feed, '06:20:00', '06:20:45', { name: 'Hay', kilograms: 0.1 }), // 45 s: a meal
        spell(EventKind.posture, '07:00:00', '07:00:15', { posture: 'lying_down' }), // a 15 s flicker
        spell(EventKind.posture, '07:00:15', '07:00:25', { posture: 'rolling' }), // short, but a roll
        spell(EventKind.posture, '07:00:25', null, { posture: 'standing' }),
      ],
      targets,
      window,
      at('08:00:00'),
    );
    expect(day.hydration.events).toEqual([]);
    expect(day.nutrition.feeds).toHaveLength(1);
    expect(day.timeline.map((t) => [t.kind, t.at.slice(11, 19)])).toEqual([
      ['standing', '06:00:00'],
      ['eating', '06:20:00'],
      ['standing', '06:20:45'],
      ['rolling', '07:00:15'],
      ['standing', '07:00:25'],
    ]);
  });

  it('follows every spell out with "in", and sees nothing while the horse is out', () => {
    const { day } = summariseDay(
      [
        event(EventKind.posture, '06:00', null, { posture: 'standing' }),
        event(EventKind.away, '09:00', '10:00', {}),
        // A false sighting while the stall was empty.
        event(EventKind.drink, '09:20', '09:25', { litres: 2 }),
      ],
      targets,
      window,
      new Date('2026-05-01T11:00:00Z'),
    );
    expect(day.timeline.map((t) => [t.kind, t.at.slice(11, 16), t.seconds])).toEqual([
      ['standing', '06:00', 10800],
      ['out', '09:00', 3600],
      ['in', '10:00', 0],
      ['standing', '10:00', null],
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
  const base = {
    litres: 40,
    kilograms: 10,
    drinkingSeconds: 600,
    drinks: 5,
    eatingSeconds: 3600,
    meals: 3,
    sightings: 20,
    outMinutes: 0,
    eaten: 1,
    activeHours: 4,
    careVisits: 4,
    rolls: 0,
    lyingMinutes: 0,
    wellness: 0.95,
  };

  const normal = { drinkingSeconds: 600, eatingSeconds: 3600 };
  const day = { normal, share: 1 };
  const key = (totals: object, context: { normal: typeof normal | null; share: number } = day) =>
    narrate({ ...base, ...totals }, targets, context).narrative;

  it('flags a worrying day before praising a good one', () => {
    expect(narrate({ ...base, rolls: 3 }, targets, day).title).toBe('Restless & Rolling');
    expect(narrate(base, targets, day).title).toBe('Vibrant & Calm');
    // The app shows a stock narrative in the member's language by its key.
    expect(key({ rolls: 3 })).toBe('restless');
    expect(key({})).toBe('vibrant');
  });

  it('judges water and feed by time, against the normal for the horse', () => {
    // Litres and kilograms no longer count: only the time spent.
    expect(key({ litres: 1, kilograms: 0.1, eaten: 0.02 })).toBe('vibrant');
    expect(key({ drinkingSeconds: 300 })).toBe('light_on_water');
    expect(key({ eatingSeconds: 1500 })).toBe('off_feed');
    // A horse that always eats little is not picky on a day like its others.
    expect(key({ eatingSeconds: 390 }, { normal: { drinkingSeconds: 600, eatingSeconds: 400 }, share: 1 })).toBe('vibrant');
  });

  it('judges a day still running only as far as it has gone', () => {
    // At 6 a.m., a quarter of the day: a quarter of the normal is on track.
    expect(key({ drinkingSeconds: 160, eatingSeconds: 950, activeHours: 1 }, { normal, share: 0.25 })).toBe('vibrant');
    expect(key({ drinkingSeconds: 50, eatingSeconds: 950, activeHours: 1 }, { normal, share: 0.25 })).toBe('light_on_water');
  });

  it('with no normal yet, only a day without any drink or meal is light', () => {
    expect(key({ drinkingSeconds: 30 }, { normal: null, share: 1 })).toBe('vibrant');
    expect(key({ drinkingSeconds: 0, drinks: 0 }, { normal: null, share: 1 })).toBe('light_on_water');
    // Too early in the day to call the waterer missed.
    expect(key({ drinkingSeconds: 0, drinks: 0, activeHours: 1.2 }, { normal: null, share: 0.3 })).toBe('vibrant');
  });

  it('says nothing of water or feed where the camera has no waterer or feeder drawn', () => {
    const dry = { drinks: 0, meals: 0, drinkingSeconds: 0, eatingSeconds: 0 };
    expect(key(dry, { normal: null, share: 1 })).toBe('light_on_water');
    expect(narrate({ ...base, ...dry }, targets, { normal: null, share: 1, watched: { water: false, feed: false } }).narrative).toBe('vibrant');
    expect(narrate({ ...base, ...dry }, targets, { normal: null, share: 1, watched: { water: false, feed: true } }).narrative).toBe('off_feed');
  });

  it('names a day without a groom visit before how much the horse moved', () => {
    // Seven hours out, no visit: the visit is what the owner needs to know.
    const sunday = { careVisits: 0, outMinutes: 420, activeHours: 7.5 };
    expect(narrate({ ...base, ...sunday }, targets, day)).toEqual({
      narrative: 'no_care',
      title: 'No Groom Visit',
      mood: 'without a groom visit',
    });
    // Not yet: a morning without one is no news.
    expect(key({ careVisits: 0 }, { normal, share: 0.3 })).not.toBe('no_care');
  });

  it('calls a long spell outside what it was, and high activity calmly', () => {
    expect(narrate({ ...base, outMinutes: 420, activeHours: 7.5 }, targets, day).title).toBe('Long Day Outside');
    expect(narrate({ ...base, outMinutes: 30, activeHours: 6 }, targets, day)).toMatchObject({
      title: 'Active Day',
      mood: 'active and on the move',
    });
  });

  it('says so when the cameras saw nothing, rather than blame the horse', () => {
    const blank = { sightings: 0, drinks: 0, meals: 0, drinkingSeconds: 0, eatingSeconds: 0, activeHours: 0 };
    expect(key(blank)).toBe('unseen');
    expect(key(blank, { normal, share: 0.2 })).not.toBe('unseen');
  });

  it('takes the normal from the days the horse was seen, and needs three', () => {
    const seen = { drinks: 5, meals: 3, drinkingSeconds: 600, eatingSeconds: 1200 };
    const blank = { drinks: 0, meals: 0, drinkingSeconds: 0, eatingSeconds: 0 };
    expect(normalOf([seen, blank, seen])).toBeNull();
    expect(normalOf([seen, blank, seen, { ...seen, eatingSeconds: 2400 }])).toEqual({
      drinkingSeconds: 600,
      eatingSeconds: 1600,
    });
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

describe('targetsOf', () => {
  const horse = {
    dailyWaterTargetL: new Prisma.Decimal(38.5),
    dailyFeedKg: new Prisma.Decimal(9.5),
    drinkingGoalMin: null,
    eatingGoalH: null,
    dailyActiveGoalH: null,
    dailyCareScheduled: null,
    groomName: 'Antoine L.',
  };
  const stable = { drinkingMinutes: 8, eatingHours: 6, activeHours: 3, careVisits: 4 };

  it("follows the stable's goals where the horse has none of its own", () => {
    expect(targetsOf(horse, stable)).toMatchObject({
      drinkingSeconds: 480,
      eatingSeconds: 6 * 3600,
      activeHours: 3,
      careVisits: 4,
    });
  });

  it("keeps the horse's own goal for each vital it overrides, zero included", () => {
    expect(
      targetsOf(
        {
          ...horse,
          drinkingGoalMin: new Prisma.Decimal(5.5),
          dailyActiveGoalH: new Prisma.Decimal(0),
          dailyCareScheduled: 2,
        },
        stable,
      ),
    ).toMatchObject({ drinkingSeconds: 330, eatingSeconds: 6 * 3600, activeHours: 0, careVisits: 2 });
  });

  it('starts from the standards before an admin sets any', () => {
    expect(targetsOf(horse)).toMatchObject({
      drinkingSeconds: 360,
      eatingSeconds: 5 * 3600,
      activeHours: 4,
      careVisits: 5,
    });
  });
});
