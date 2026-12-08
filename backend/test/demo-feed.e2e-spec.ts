import { DateTime } from 'luxon';
import { DemoFeed, DEMO_DAYS_BACK } from '../src/demo/demo-feed';
import { bearer, createUser, Harness, login, startApp } from './harness';

const horse = (ownerId: string, name: string) => ({
  name,
  ownerId,
  breed: 'Arabian',
  birthYear: 2016,
  heightHands: 15.1,
  discipline: 'Endurance',
  coatLabel: 'Black',
  coatPreset: 'black' as const,
});

describe('DemoFeed', () => {
  let h: Harness;
  let feed: DemoFeed;

  beforeAll(async () => {
    process.env.DEMO_MEMBER_EMAILS = 'Review@hcs.test';
    h = await startApp();
    feed = h.app.get(DemoFeed);
  });
  afterAll(async () => {
    delete process.env.DEMO_MEMBER_EMAILS;
    await h.close();
  });

  it("files two weeks and today for a demo member's horse, once, and leaves others alone", async () => {
    const demo = await createUser(h.prisma, 'review@hcs.test');
    const other = await createUser(h.prisma, 'owner@hcs.test');
    const demoHorse = await h.prisma.horse.create({ data: horse(demo.id, 'Obsidian Crown') });
    const otherHorse = await h.prisma.horse.create({ data: horse(other.id, 'Comet') });

    // Mid-afternoon (the tests' club is UTC), so today is partly written.
    const now = DateTime.utc().startOf('day').plus({ hours: 15 }).toJSDate();
    await feed.feed(now);

    const events = await h.prisma.horseEvent.count({ where: { horseId: demoHorse.id } });
    expect(events).toBeGreaterThan(DEMO_DAYS_BACK * 30);
    expect(await h.prisma.horseEvent.count({ where: { startedAt: { gt: now } } })).toBe(0);
    expect(await h.prisma.dailyReport.count({ where: { horseId: demoHorse.id } })).toBe(DEMO_DAYS_BACK);
    expect(await h.prisma.horseEvent.count({ where: { horseId: otherHorse.id } })).toBe(0);
    // Only the last posture is still open.
    expect(
      await h.prisma.horseEvent.count({ where: { horseId: demoHorse.id, kind: 'posture', endedAt: null } }),
    ).toBe(1);

    // Again: nothing doubled.
    await feed.feed(now);
    expect(await h.prisma.horseEvent.count({ where: { horseId: demoHorse.id } })).toBe(events);

    // Later the same day: the rest of the day so far is written.
    await feed.feed(new Date(now.getTime() + 6 * 3600_000));
    expect(await h.prisma.horseEvent.count({ where: { horseId: demoHorse.id } })).toBeGreaterThan(events);

    // What the app shows the demo member.
    const { accessToken } = await login(h, 'review@hcs.test');
    const reports = await h
      .http()
      .get(`/me/horses/${demoHorse.id}/reports`)
      .set(bearer(accessToken))
      .expect(200);
    expect(reports.body.length).toBeGreaterThanOrEqual(DEMO_DAYS_BACK);
    expect(reports.body.every((r: { wellness: number }) => r.wellness > 0.5)).toBe(true);
    const day = await h.http().get(`/me/horses/${demoHorse.id}/day`).set(bearer(accessToken)).expect(200);
    expect(day.body.care.entries.length).toBeGreaterThan(0);
  });
});
