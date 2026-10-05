import { Role } from '@prisma/client';
import { bearer, createUser, Harness, login, startApp } from './harness';

const SECRET = process.env.MEDIA_SECRET!;

/**
 * The relay asks POST /media/auth before letting anyone publish or read a
 * path; these act as the relay would.
 */
describe('live camera access', () => {
  let h: Harness;
  let admin: string;
  let owner: { id: string; token: string };
  let stranger: { id: string; token: string };
  let horseId: string;
  let cameraId: string;
  let path: string;

  const ask = (body: object) => h.http().post('/media/auth').send(body);
  const read = (token: string, cam = cameraId) =>
    ask({ action: 'read', protocol: 'hls', path: `cam-${cam}`, token });

  beforeAll(async () => {
    h = await startApp();
    await createUser(h.prisma, 'admin@club.test', Role.admin);
    const a = await createUser(h.prisma, 'owner@club.test');
    const b = await createUser(h.prisma, 'stranger@club.test');
    admin = (
      await h
        .http()
        .post('/auth/admin/login')
        .send({ email: 'admin@club.test', password: 'password123' })
    ).body.accessToken;
    owner = { id: a.id, token: (await login(h, 'owner@club.test')).accessToken };
    stranger = { id: b.id, token: (await login(h, 'stranger@club.test')).accessToken };

    const as = (url: string, body: object) =>
      h.http().post(url).set(bearer(admin)).send(body).expect(201);
    const stall = (await as('/admin/stalls', { code: 'C-1' })).body;
    cameraId = (
      await as('/admin/cameras', {
        stallId: stall.id,
        name: 'C-1 cam',
        streamUrl: 'rtsp://cam:secret@192.168.1.20:554/stream1',
      })
    ).body.id;
    path = `cam-${cameraId}`;
    horseId = (
      await as('/admin/horses', {
        name: 'Qasim',
        breed: 'Arabian',
        birthYear: 2015,
        heightHands: 15,
        discipline: 'Show',
        coat: 'Bay',
        coatPreset: 'bay',
        ownerId: owner.id,
        stallId: stall.id,
      })
    ).body.id;
  });
  afterAll(() => h.close());

  const ticketFor = (token: string) =>
    h.http().get(`/me/horses/${horseId}/cameras`).set(bearer(token));

  it("tells the owner their horse has a camera, never the camera's address", async () => {
    const horses = await h.http().get('/me/horses').set(bearer(owner.token)).expect(200);
    expect(horses.body[0].stall.cameras).toBe(1);
    expect(JSON.stringify(horses.body)).not.toContain('rtsp://');

    const tickets = (await ticketFor(owner.token)).body;
    expect(tickets).toHaveLength(1);
    expect(tickets[0]).toMatchObject({ cameraId, name: 'C-1 cam', path: `/${path}/index.m3u8` });
    expect(JSON.stringify(tickets)).not.toContain('rtsp://');
  });

  it('lets the owner watch with a ticket, and no one else', async () => {
    const [ticket] = (await ticketFor(owner.token)).body;
    await read(ticket.token).expect(200);

    await ticketFor(stranger.token).expect(404);
    await read(owner.token).expect(401); // an access token is not a ticket
    await read(ticket.token, '00000000-0000-4000-8000-000000000000').expect(401);
    await read('').expect(401);
    await ask({ action: 'publish', path, token: ticket.token }).expect(401);
  });

  it('takes a ticket away with the horse', async () => {
    const [ticket] = (await ticketFor(owner.token)).body;
    await h
      .http()
      .patch(`/admin/horses/${horseId}`)
      .set(bearer(admin))
      .send({ ownerId: stranger.id })
      .expect(200);
    await read(ticket.token).expect(401);

    const [theirs] = (await ticketFor(stranger.token)).body;
    await read(theirs.token).expect(200);
  });

  it('gives the relay, and only the relay, the camera address', async () => {
    await ask({ user: 'relay', password: SECRET, action: 'publish', path }).expect(200);
    await ask({ user: 'relay', password: 'guess', action: 'publish', path }).expect(401);

    const source = await h
      .http()
      .get(`/media/source/${cameraId}`)
      .set('x-media-secret', SECRET)
      .expect(200);
    expect(source.text).toBe('rtsp://cam:secret@192.168.1.20:554/stream1');
    await h.http().get(`/media/source/${cameraId}`).expect(404);
  });

  it("lets the camera's YOLO pipeline read it with its key", async () => {
    const key = (
      await h.http().post(`/admin/cameras/${cameraId}/key`).set(bearer(admin)).expect(201)
    ).body.apiKey;
    await ask({ user: 'yolo', password: key, action: 'read', protocol: 'rtsp', path }).expect(200);
    await ask({ user: 'yolo', password: 'hcs_nope', action: 'read', path }).expect(401);
  });

  it('lets admins preview any camera', async () => {
    const preview = await h
      .http()
      .get(`/admin/cameras/${cameraId}/stream`)
      .set(bearer(admin))
      .expect(200);
    await read(preview.body.token).expect(200);
  });
});
