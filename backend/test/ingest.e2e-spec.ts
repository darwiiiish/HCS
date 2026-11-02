import { Role } from '@prisma/client';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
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
    // Feed by time: 15 minutes of a day's 5 hours.
    expect(day.body.nutrition).toMatchObject({ consumed: 0.05, targetSeconds: 18000 });
    expect(day.body.hydration.targetSeconds).toBe(360);
    // The standing spell was closed by the lie-down; the lie-down is current.
    expect(day.body.behaviour).toEqual([
      { kind: 'standing', at: todayAt(0, 10), minutes: 40, clip: null },
      { kind: 'lying_down', at: todayAt(0, 50), minutes: null, clip: null },
    ]);
    // The timeline: one thing at a time, the feed over the start of the lie-down.
    expect(day.body.timeline.map((t: { kind: string; at: string; seconds: number | null }) => [t.kind, t.at, t.seconds])).toEqual([
      ['drinking', todayAt(0, 5), 120],
      ['standing', todayAt(0, 10), 1200],
      ['drinking', todayAt(0, 30), 60],
      ['standing', todayAt(0, 31), 540],
      ['eating', todayAt(0, 40), 900],
      ['lying_down', todayAt(0, 55), null],
    ]);
  });

  it('ignores repeats and explains what it skipped', async () => {
    const res = await ingest([
      { kind: 'drink', startedAt: todayAt(0, 5), endedAt: todayAt(0, 7), data: { litres: 6 }, externalId: 'd1' },
      { kind: 'drink', startedAt: todayAt(0, 8), endedAt: todayAt(0, 9), data: { litres: 1 }, confidence: 0.2 },
      { kind: 'feed', startedAt: todayAt(0, 8), data: { name: 'Hay', kilograms: 1 } },
      { kind: 'activity', startedAt: todayAt(0, 8), endedAt: todayAt(0, 9), data: { name: 'Walk', place: 'moon' } },
    ]).expect(200);
    expect(res.body.accepted).toBe(0);
    expect(res.body.duplicates).toBe(1);
    expect(res.body.skipped.map((s: { index: number }) => s.index)).toEqual([1, 2, 3]);
  });

  it('files a report for a finished day when late detections arrive', async () => {
    await ingest([
      { kind: 'drink', startedAt: yesterdayAt(9), endedAt: yesterdayAt(9, 2), data: { litres: 30, clip: 'late-drink.mp4' } },
      // Too short to be a drink: in neither the figures nor the videos.
      { kind: 'drink', startedAt: yesterdayAt(9, 30), endedAt: new Date(Date.parse(yesterdayAt(9, 30)) + 20_000).toISOString(), data: { litres: 1, clip: 'late-sip.mp4' } },
      { kind: 'activity', startedAt: yesterdayAt(10), endedAt: yesterdayAt(12), data: { name: 'Paddock Free Roam', place: 'paddock', location: 'Meadow Paddock' } },
    ]).expect(200);

    const folio = await h.http().get(`/me/horses/${horseId}/reports`).set(bearer(member)).expect(200);
    const [today, yesterday] = folio.body;
    expect(today.provisional).toBe(true);
    expect(yesterday).toMatchObject({
      provisional: false,
      litresTarget: 40,
      drinkingSeconds: 120,
      drinks: 1,
      activeHours: 2,
      moments: [{ place: 'Meadow Paddock', title: 'Paddock Free Roam' }],
    });
    // Only clips still kept get a video: with the files gone, none.
    const dir = process.env.RECORDINGS_DIR!;
    const clips = ['late-drink.mp4', 'late-drink.jpg', 'late-sip.mp4'].map((f) => join(dir, f));
    clips.forEach((c) => rmSync(c, { force: true }));
    const without = await h.http().get(`/me/horses/${horseId}/reports`).set(bearer(member)).expect(200);
    expect(without.body[1].videos).toEqual([]);

    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'late-drink.mp4'), 'the horse drinking');
    writeFileSync(join(dir, 'late-drink.jpg'), 'its middle frame');
    writeFileSync(join(dir, 'late-sip.mp4'), 'a sip');
    const again = await h.http().get(`/me/horses/${horseId}/reports`).set(bearer(member)).expect(200);
    const videos = again.body[1].videos;
    expect(videos).toEqual([
      {
        kind: 'drinking',
        at: yesterdayAt(9),
        seconds: 120,
        url: expect.stringMatching(/^\/recordings\/late-drink\.mp4\?exp=\d+&sig=/),
        thumb: expect.stringMatching(/^\/recordings\/late-drink\.jpg\?exp=\d+&sig=/),
      },
    ]);
    // Its thumbnail shows for anyone with the link too.
    const frame = await h.http().get(videos[0].thumb).expect(200);
    expect(frame.headers['content-type']).toMatch(/image\/jpeg/);
    // Anyone with the link watches the clip: no sign-in.
    const watched = await h.http().get(videos[0].url).expect(200);
    expect(watched.body.toString()).toBe('the horse drinking');
    clips.forEach((c) => rmSync(c, { force: true }));
  });

  it('keeps what the camera sees now, and tells the owner the AI is watching', async () => {
    await h
      .http()
      .post('/ingest/heartbeat')
      .set('x-api-key', apiKey)
      .send({ posture: 'lying_down', confidence: 0.87, person: true, horse: true })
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
    expect(day.body.vision).toMatchObject({ watching: true, inStall: true, outSince: null });
    expect(Array.isArray(day.body.alerts)).toBe(true);

    // Out of the stall now: the spell counts while it runs, and the owner is told.
    const realtime = h.app.get(RealtimeService);
    const told = jest.spyOn(realtime, 'horseDayUpdated');
    const since = new Date(Date.now() - 20 * 60_000).toISOString();
    await h
      .http()
      .post('/ingest/heartbeat')
      .set('x-api-key', apiKey)
      .send({ posture: null, person: false, horse: false, outSince: since })
      .expect(204);
    expect(told).toHaveBeenCalledWith(horseId, expect.any(String));
    told.mockRestore();
    const out = await h.http().get(`/me/horses/${horseId}/day`).set(bearer(member)).expect(200);
    expect(out.body.vision).toMatchObject({ inStall: false, outSince: since });
    expect(out.body.away[0]).toMatchObject({ ongoing: true });
    expect(out.body.away[0].minutes).toBeLessThanOrEqual(20);
    await h
      .http()
      .post('/ingest/heartbeat')
      .set('x-api-key', apiKey)
      .send({ posture: 'lying_down', confidence: 0.87, person: true, horse: true, outSince: null })
      .expect(204);
    const back = await h.http().get(`/me/horses/${horseId}/day`).set(bearer(member)).expect(200);
    expect(back.body.away.filter((a: { ongoing: boolean }) => a.ongoing)).toEqual([]);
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

  it('tells the pipeline where the feeder and waterer are', async () => {
    const zones = [
      { id: 'w1', kind: 'water', label: 'Waterer', x: 0.1, y: 0.2, w: 0.1, h: 0.1, rate: 4 },
      { id: 'f1', kind: 'feed', label: 'Hay net', x: 0.6, y: 0.1, w: 0.2, h: 0.2, rate: 0.03 },
    ];
    await h
      .http()
      .put(`/admin/cameras/${cameraId}/zones`)
      .set(bearer(admin))
      .send({ zones: [{ ...zones[0], kind: 'bath' }] })
      .expect(400);
    await h.http().put(`/admin/cameras/${cameraId}/zones`).set(bearer(admin)).send({ zones }).expect(200);
    const config = await h.http().get('/ingest/config').set('x-api-key', apiKey).expect(200);
    expect(config.body).toEqual({ zones });
  });

  it('records time out of the stall, and visits with their recording', async () => {
    await ingest([
      { kind: 'away', startedAt: todayAt(0, 1), endedAt: todayAt(0, 4), data: {}, externalId: 'a1' },
      {
        kind: 'care',
        startedAt: todayAt(0, 2),
        endedAt: todayAt(0, 3),
        data: { task: 'Stall visit', note: 'Seen by the stall camera', clip: 'cam-1.mp4' },
        externalId: 'c1',
      },
      { kind: 'care', startedAt: todayAt(0, 2), endedAt: todayAt(0, 3), data: { task: 'Visit', clip: '../etc/passwd' }, externalId: 'c2' },
    ]).expect(200);
    const day = await h.http().get(`/me/horses/${horseId}/day`).set(bearer(member)).expect(200);
    expect(day.body.away).toEqual([
      { at: todayAt(0, 1), until: todayAt(0, 4), minutes: 3, seconds: 180, ongoing: false, clip: null, returnClip: null },
    ]);
    expect(day.body.activity.sessions).toEqual([expect.objectContaining({ at: todayAt(0, 1), seconds: 180 })]);
    // The dashboard carries alerts only, never information notices: not the
    // outings, nor the horse out, a visitor or the camera AI quiet.
    expect(day.body.presentation.notices.map((n: { tone: string }) => n.tone)).toEqual(
      day.body.alerts.map(() => 'alert'),
    );

    const events = await h.http().get(`/admin/horses/${horseId}/events`).set(bearer(admin)).expect(200);
    const care = events.body.filter((e: { kind: string }) => e.kind === 'care');
    // A clip name that is not a plain file name is dropped.
    expect(care.map((e: { data: { clip?: string } }) => e.data.clip ?? null).sort()).toEqual(['cam-1.mp4', null]);

    await h.prisma.horseEvent.deleteMany({ where: { externalId: { in: ['a1', 'c1', 'c2'] } } });
  });

  it('plays a recording to an admin through a signed, short-lived link', async () => {
    const dir = process.env.RECORDINGS_DIR!;
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'cam-1.mp4'), 'not really a video');

    await h.http().get('/admin/recordings/cam-1.mp4').set(bearer(member)).expect(403);
    await h.http().get('/admin/recordings/nope.mp4').set(bearer(admin)).expect(404);
    const { url } = (
      await h.http().get('/admin/recordings/cam-1.mp4').set(bearer(admin)).expect(200)
    ).body;
    const played = await h.http().get(url).expect(200);
    expect(played.body.toString()).toBe('not really a video');
    await h.http().get(url.replace(/sig=[^&]+/, 'sig=forged')).expect(401);
    await h.http().get('/recordings/cam-1.mp4').expect(401);

    // The horse's owner may play it too, once a visit to their horse has it.
    await h.http().get(`/me/horses/${horseId}/recordings/cam-1.mp4`).set(bearer(member)).expect(404);
    await ingest([
      { kind: 'care', startedAt: todayAt(0, 5), endedAt: todayAt(0, 6), data: { task: 'Stall visit', clip: 'cam-1.mp4' }, externalId: 'c3' },
    ]).expect(200);
    const mine = await h.http().get(`/me/horses/${horseId}/recordings/cam-1.mp4`).set(bearer(member)).expect(200);
    await h.http().get(mine.body.url).expect(200);
    const day = await h.http().get(`/me/horses/${horseId}/day`).set(bearer(member)).expect(200);
    expect(day.body.care.entries.find((e: { clip: string | null }) => e.clip)?.clip).toBe('cam-1.mp4');
    expect(day.body.presentation).toMatchObject({ notices: expect.any(Array) });
    await h.prisma.horseEvent.deleteMany({ where: { externalId: 'c3' } });
  });

  it('attaches the clips the pipeline cuts afterwards, to any detection', async () => {
    await ingest([
      { kind: 'drink', startedAt: todayAt(0, 12), endedAt: todayAt(0, 13), data: { litres: 4 }, externalId: 'cd1' },
      { kind: 'posture', startedAt: todayAt(0, 14), data: { posture: 'standing' }, externalId: 'cp1' },
    ]).expect(200);
    const attach = (clips: object[], key = apiKey) =>
      h.http().post('/ingest/clips').set('x-api-key', key).send({ clips });

    await attach([{ externalId: 'cd1', clip: 'cam-1.mp4' }], 'hcs_wrong').expect(401);
    await attach([{ externalId: 'cd1', clip: '../etc/passwd' }]).expect(400);
    const res = await attach([
      { externalId: 'cd1', clip: 'cd1.mp4' },
      { externalId: 'cp1', clip: 'cp1.mp4' },
      { externalId: 'not-posted-yet', clip: 'x.mp4' },
    ]).expect(200);
    expect(res.body).toEqual({ attached: expect.arrayContaining(['cd1', 'cp1']), missing: ['not-posted-yet'] });

    const day = await h.http().get(`/me/horses/${horseId}/day`).set(bearer(member)).expect(200);
    const drink = day.body.hydration.events.find((e: { at: string }) => e.at === todayAt(0, 12));
    expect(drink).toMatchObject({ litres: 4, clip: 'cd1.mp4' });
    expect(day.body.behaviour.find((p: { at: string }) => p.at === todayAt(0, 14))?.clip).toBe('cp1.mp4');
    // A clip with a thumbnail beside it comes with a link to it; one without, none.
    const recordings = process.env.RECORDINGS_DIR!;
    mkdirSync(recordings, { recursive: true });
    writeFileSync(join(recordings, 'cd1.jpg'), 'the drink, mid-way');
    const withThumbs = await h.http().get(`/me/horses/${horseId}/day`).set(bearer(member)).expect(200);
    expect(withThumbs.body.thumbnails).toEqual({
      'cd1.mp4': expect.stringMatching(/^\/recordings\/cd1\.jpg\?exp=\d+&sig=/),
    });
    rmSync(join(recordings, 'cd1.jpg'), { force: true });

    // An away's coming back is attached beside its going out, and its owner may play both.
    await ingest([
      { kind: 'away', startedAt: todayAt(0, 15), endedAt: todayAt(0, 16), data: {}, externalId: 'ca1' },
    ]).expect(200);
    await attach([{ externalId: 'ca1', clip: 'ca1.mp4', slot: 'elsewhere' }]).expect(400);
    await attach([
      { externalId: 'ca1', clip: 'ca1.mp4' },
      { externalId: 'ca1', clip: 'ca1-returnClip.mp4', slot: 'returnClip' },
    ]).expect(200);
    const outing = await h.http().get(`/me/horses/${horseId}/day`).set(bearer(member)).expect(200);
    expect(outing.body.away.find((a: { at: string }) => a.at === todayAt(0, 15))).toMatchObject({
      clip: 'ca1.mp4',
      returnClip: 'ca1-returnClip.mp4',
    });
    const dir = process.env.RECORDINGS_DIR!;
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'ca1-returnClip.mp4'), 'the horse coming back');
    await h.http().get(`/me/horses/${horseId}/recordings/ca1-returnClip.mp4`).set(bearer(member)).expect(200);

    // Another stall's camera cannot touch this stall's detections.
    const as = (path: string, body: object) =>
      h.http().post(path).set(bearer(admin)).send(body).expect(201);
    const other = await as('/admin/stalls', { code: 'C-9' });
    const otherCam = (await as('/admin/cameras', { stallId: other.body.id, name: 'C-9 cam' })).body.id;
    const otherKey = (await as(`/admin/cameras/${otherCam}/key`, {})).body.apiKey;
    const theirs = await attach([{ externalId: 'cd1', clip: 'evil.mp4' }], otherKey).expect(200);
    expect(theirs.body).toEqual({ attached: [], missing: ['cd1'] });

    await h.prisma.horseEvent.deleteMany({ where: { externalId: { in: ['cd1', 'cp1', 'ca1'] } } });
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
      { task: 'Hoof Pick', note: 'All good', clip: null, at: todayAt(0, 20), minutes: 20, seconds: 1200 },
    ]);

    await h.http().delete(`/admin/events/${created.body.id}`).set(bearer(admin)).expect(204);
    day = await h.http().get(`/me/horses/${horseId}/day`).set(bearer(member));
    expect(day.body.care.entries).toEqual([]);
  });

  it("gives a horse new to a stall the posture its camera already sees", async () => {
    // A stall whose camera last saw a horse standing; a new horse moves in and stays standing.
    const as = (path: string, body: object) =>
      h.http().post(path).set(bearer(admin)).send(body).expect(201);
    const stall = await as('/admin/stalls', { code: 'C-3' });
    const camera = (await as('/admin/cameras', { stallId: stall.body.id, name: 'C-3 cam' })).body;
    const key = (await as(`/admin/cameras/${camera.id}/key`, {})).body.apiKey;
    const owner = await h.prisma.user.findUniqueOrThrow({ where: { email: 'owner@club.test' } });
    const newcomer = (
      await as('/admin/horses', {
        name: 'Bashayer',
        breed: 'Arabian',
        birthYear: 2019,
        heightHands: 15,
        discipline: 'Endurance',
        coat: 'Grey',
        coatPreset: 'chestnut',
        ownerId: owner.id,
        stallId: stall.body.id,
      })
    ).body.id;
    const beat = (body: object) =>
      h.http().post('/ingest/heartbeat').set('x-api-key', key).send(body).expect(204);
    const timeline = async () =>
      (await h.http().get(`/me/horses/${newcomer}/day`).set(bearer(member)).expect(200)).body.timeline.map(
        (t: { kind: string; seconds: number | null }) => [t.kind, t.seconds],
      );
    expect(await timeline()).toEqual([]);

    // Out of view, or not settled on a posture: nothing to go on.
    await beat({ posture: null, person: false, horse: true });
    await beat({ posture: 'standing', confidence: 0.9, person: false, horse: false });
    expect(await timeline()).toEqual([]);

    await beat({ posture: 'standing', confidence: 0.9, person: false, horse: true });
    await beat({ posture: 'standing', confidence: 0.9, person: true, horse: true });
    expect(await timeline()).toEqual([['standing', null]]);
    const seen = await h.prisma.horseEvent.findMany({ where: { horseId: newcomer } });
    expect(seen).toMatchObject([{ kind: 'posture', source: 'vision', data: { posture: 'standing' }, endedAt: null }]);

    // The pipeline's next change follows on from it.
    const lay = new Date(Date.now() + 1000).toISOString();
    await h
      .http()
      .post('/ingest/events')
      .set('x-api-key', key)
      .send({ events: [{ kind: 'posture', startedAt: lay, confidence: 0.9, externalId: 'c3-lie', data: { posture: 'lying_down' } }] })
      .expect(200);
    const after = await h.prisma.horseEvent.findMany({ where: { horseId: newcomer }, orderBy: { startedAt: 'asc' } });
    expect(after.map((e) => [(e.data as { posture: string }).posture, e.endedAt?.toISOString() ?? null])).toEqual([
      ['standing', lay],
      ['lying_down', null],
    ]);
    // And a horse already seen in its stall is left to the pipeline.
    await beat({ posture: 'standing', confidence: 0.9, person: false, horse: true });
    expect(await h.prisma.horseEvent.count({ where: { horseId: newcomer } })).toBe(2);
  });
});
