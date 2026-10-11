import { Role } from '@prisma/client';
import { VisionWatch } from '../src/days/vision-watch';
import { RealtimeService } from '../src/realtime/realtime.service';
import { bearer, createUser, Harness, login, startApp } from './harness';

/** Today (UTC, the test club's zone) at [hh]:[mm]. */
function todayAt(hh: number, mm = 0): string {
  const d = new Date();
  d.setUTCHours(hh, mm, 0, 0);
  return d.toISOString();
}

function yesterdayAt(hh: number, mm = 0): string {
  const d = new Date(todayAt(hh, mm));
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString();
}

describe('vision ingest', () => {
  let h: Harness;
  let admin: string;
  let member: string;
  let horseId: string;
  let cameraId: string;
  let apiKey: string;

  beforeAll(async () => {
    h = await startApp();
    await createUser(h.prisma, 'admin@club.test', Role.admin);
    const owner = await createUser(h.prisma, 'owner@club.test');
    admin = (
      await h
        .http()
        .post('/auth/admin/login')
        .send({ email: 'admin@club.test', password: 'password123' })
    ).body.accessToken;
    member = (await login(h, 'owner@club.test')).accessToken;

    const as = (path: string, body: object) =>
      h.http().post(path).set(bearer(admin)).send(body).expect(201);
    const stall = await as('/admin/stalls', { code: 'B-2' });
    cameraId = (await as('/admin/cameras', { stallId: stall.body.id, name: 'B-2 cam' })).body.id;
    horseId = (
      await as('/admin/horses', {
        name: 'Saffron',
        breed: 'Thoroughbred',
        birthYear: 2018,
        heightHands: 16.2,
        discipline: 'Racing',
        coat: 'Chestnut',
        coatPreset: 'chestnut',
        ownerId: owner.id,
        stallId: stall.body.id,
        dailyWaterTargetL: 40,
        dailyFeedKg: 10,
      })
    ).body.id;
    // Credit yesterday's detections too: the stay began "now" when created.
    await h.prisma.horseStallStay.updateMany({
      where: { horseId },
      data: { startedAt: new Date(yesterdayAt(0)) },
    });
    apiKey = (await as(`/admin/cameras/${cameraId}/key`, {})).body.apiKey;
  });
  afterAll(() => h.close());

  const ingest = (events: object[], key = apiKey) =>
    h.http().post('/ingest/events').set('x-api-key', key).send({ events });

  it('rejects a bad API key', async () => {
    await ingest([], 'hcs_wrong').expect(401);
    await h.http().post('/ingest/events').send({ events: [] }).expect(401);
  });

  it('stops taking a key once the admin issues a new one or revokes it', async () => {
    const old = apiKey;
    apiKey = (
      await h.http().post(`/admin/cameras/${cameraId}/key`).set(bearer(admin)).expect(201)
    ).body.apiKey;
    await h.http().post('/ingest/heartbeat').set('x-api-key', old).expect(401);
    await h.http().post('/ingest/heartbeat').set('x-api-key', apiKey).expect(204);

    const camera = await h.prisma.camera.findUniqueOrThrow({ where: { id: cameraId } });
    expect(camera.lastSeenAt).not.toBeNull();
    expect(camera.keyHash).not.toContain(apiKey);
  });

  it('credits detections to the horse in the stall and builds its day', async () => {
    const res = await ingest([
      { kind: 'drink', startedAt: todayAt(0, 5), endedAt: todayAt(0, 7), data: { litres: 6 }, confidence: 0.9, externalId: 'd1' },
      { kind: 'drink', startedAt: todayAt(0, 30), endedAt: todayAt(0, 31), data: { litres: 4 }, externalId: 'd2' },
      { kind: 'feed', startedAt: todayAt(0, 40), endedAt: todayAt(0, 55), data: { name: 'Morning Mash', kilograms: 2.5 }, externalId: 'f1' },
      { kind: 'posture', startedAt: todayAt(0, 10), data: { posture: 'standing' }, externalId: 'p1' },
      { kind: 'posture', startedAt: todayAt(0, 50), data: { posture: 'lying_down' }, externalId: 'p2' },
    ]).expect(200);
    expect(res.body).toEqual({ accepted: 5, duplicates: 0, skipped: [] });

    const day = await h.http().get(`/me/horses/${horseId}/day`).set(bearer(member)).expect(200);
    expect(day.body.hydration.target).toBe(40);
    expect(day.body.hydration.events.map((e: { litres: number }) => e.litres)).toEqual([4, 6]);
    expect(day.body.hydration.events[1].seconds).toBe(120);
    expect(day.body.nutrition).toMatchObject({ consumed: 0.25, ration: 10 });
    // The standing spell was closed by the lie-down; the lie-down is current.
    expect(day.body.behaviour).toEqual([
      { kind: 'standing', at: todayAt(0, 10), minutes: 40 },
      { kind: 'lying_down', at: todayAt(0, 50), minutes: null },
    ]);
  });

  it('ignores repeats and explains what it skipped', async () => {
    const res = await ingest([
      { kind: 'drink', startedAt: todayAt(0, 5), endedAt: todayAt(0, 7), data: { litres: 6 }, externalId: 'd1' },
      { kind: 'drink', startedAt: todayAt(0, 8), endedAt: todayAt(0, 9), data: { litres: 1 }, confidence: 0.2 },
      { kind: 'feed', startedAt: todayAt(0, 8), data: { name: 'Hay', kilograms: 1 } },
      { kind: 'drink', startedAt: todayAt(0, 8), endedAt: todayAt(0, 9), data: {} },
    ]).expect(200);
    expect(res.body.accepted).toBe(0);
    expect(res.body.duplicates).toBe(1);
    expect(res.body.skipped.map((s: { index: number }) => s.index)).toEqual([1, 2, 3]);
  });

  it('files a report for a finished day when late detections arrive', async () => {
    await ingest([
      { kind: 'drink', startedAt: yesterdayAt(9), endedAt: yesterdayAt(9, 2), data: { litres: 30 } },
      { kind: 'activity', startedAt: yesterdayAt(10), endedAt: yesterdayAt(12), data: { name: 'Paddock Free Roam', place: 'paddock', location: 'Meadow Paddock' } },
    ]).expect(200);

    const folio = await h.http().get(`/me/horses/${horseId}/reports`).set(bearer(member)).expect(200);
    const [today, yesterday] = folio.body;
    expect(today.provisional).toBe(true);
    expect(yesterday).toMatchObject({
      provisional: false,
      litres: 30,
      litresTarget: 40,
      activeHours: 2,
      moments: [{ place: 'Meadow Paddock', title: 'Paddock Free Roam' }],
    });
  });

  it('keeps what the camera sees now, and tells the owner the AI is watching', async () => {
    await h
      .http()
      .post('/ingest/heartbeat')
      .set('x-api-key', apiKey)
      .send({ posture: 'lying_down', confidence: 0.87, person: true })
      .expect(204);
    const stalls = await h.http().get('/admin/stalls').set(bearer(admin)).expect(200);
    const cam = stalls.body.flatMap((s: { cameras: object[] }) => s.cameras)[0];
    expect(cam.visionStatus).toMatchObject({ posture: 'lying_down', confidence: 0.87, person: true });

    // A bare heartbeat keeps the last status; a bad one is refused.
    await h.http().post('/ingest/heartbeat').set('x-api-key', apiKey).expect(204);
    await h
      .http()
      .post('/ingest/heartbeat')
      .set('x-api-key', apiKey)
      .send({ posture: 'flying' })
      .expect(400);
    const camera = await h.prisma.camera.findUniqueOrThrow({ where: { id: cameraId } });
    expect(camera.visionStatus).toMatchObject({ posture: 'lying_down', person: true });

    const day = await h.http().get(`/me/horses/${horseId}/day`).set(bearer(member)).expect(200);
    expect(day.body.vision).toMatchObject({ watching: true });
    expect(Array.isArray(day.body.alerts)).toBe(true);
    const past = await h
      .http()
      .get(`/me/horses/${horseId}/day?date=${yesterdayAt(0).slice(0, 10)}`)
      .set(bearer(member))
      .expect(200);
    expect(past.body).toMatchObject({ vision: null, alerts: [] });

    // Silent for longer than 5 minutes: the AI is offline.
    await h.prisma.camera.update({
      where: { id: cameraId },
      data: { lastSeenAt: new Date(Date.now() - 6 * 60_000) },
    });
    const quiet = await h.http().get(`/me/horses/${horseId}/day`).set(bearer(member));
    expect(quiet.body.vision.watching).toBe(false);
  });

  it('tells the owner when a lie-down grows long or the camera falls quiet', async () => {
    const watch = h.app.get(VisionWatch);
    const realtime = h.app.get(RealtimeService);
    const told = jest.spyOn(realtime, 'horseDayUpdated');
    const now = new Date();
    const minutesAgo = (m: number) => new Date(now.getTime() - m * 60_000);

    // Quiet since 6 minutes ago (the test above): the owner is told once it crosses 5.
    await watch.look(now);
    expect(told).toHaveBeenCalledWith(horseId, expect.any(String));
    told.mockClear();

    // Quiet long ago, and no long lie-down: nothing new to say.
    await h.prisma.camera.update({ where: { id: cameraId }, data: { lastSeenAt: minutesAgo(60) } });
    await h.prisma.horseEvent.updateMany({
      where: { horseId, kind: 'posture', endedAt: null },
      data: { endedAt: minutesAgo(1) },
    });
    await watch.look(now);
    expect(told).not.toHaveBeenCalled();

    await h.prisma.horseEvent.create({
      data: {
        horseId,
        kind: 'posture',
        startedAt: minutesAgo(180.5),
        data: { posture: 'lying_down' },
        externalId: 'long-lie',
      },
    });
    await watch.look(now);
    expect(told).toHaveBeenCalledWith(horseId, expect.any(String));
    told.mockRestore();
  });

  it('lets an admin correct the record', async () => {
    const created = await h
      .http()
      .post(`/admin/horses/${horseId}/events`)
      .set(bearer(admin))
      .send({ kind: 'care', startedAt: todayAt(0, 20), endedAt: todayAt(0, 40), data: { task: 'Hoof Pick', note: 'All good' } })
      .expect(201);
    let day = await h.http().get(`/me/horses/${horseId}/day`).set(bearer(member));
    expect(day.body.care.entries).toEqual([
      { task: 'Hoof Pick', note: 'All good', at: todayAt(0, 20), minutes: 20 },
    ]);

    await h.http().delete(`/admin/events/${created.body.id}`).set(bearer(admin)).expect(204);
    day = await h.http().get(`/me/horses/${horseId}/day`).set(bearer(member));
    expect(day.body.care.entries).toEqual([]);
  });
});
