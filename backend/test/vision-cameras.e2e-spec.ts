import { Role } from '@prisma/client';
import { bearer, createUser, Harness, startApp } from './harness';

const TOKEN = 'test-vision-token-0123456789';

describe('cameras for the vision pipeline', () => {
  let h: Harness;
  let admin: string;
  let stallId: string;

  beforeAll(async () => {
    h = await startApp();
    await createUser(h.prisma, 'admin@club.test', Role.admin);
    admin = (
      await h
        .http()
        .post('/auth/admin/login')
        .send({ email: 'admin@club.test', password: 'password123' })
    ).body.accessToken;
    stallId = (await h.http().post('/admin/stalls').set(bearer(admin)).send({ code: 'A-01' }).expect(201))
      .body.id;
  });
  afterAll(() => h.close());

  const list = (token = TOKEN) => h.http().get('/vision/cameras').set('x-vision-token', token);
  const camera = async (name: string) =>
    (await h.http().post('/admin/cameras').set(bearer(admin)).send({ stallId, name }).expect(201)).body.id;
  const newKey = async (id: string) =>
    (await h.http().post(`/admin/cameras/${id}/key`).set(bearer(admin)).expect(201)).body.apiKey;

  it('is only for the pipeline', async () => {
    await h.http().get('/vision/cameras').expect(401);
    await list('test-vision-token-wrong-0000').expect(401);
    await list().expect(200);
  });

  it('lists each camera with a key, so a new key is watched at once', async () => {
    const id = await camera('A-01 cam');
    await camera('no key yet');
    expect((await list().expect(200)).body).toEqual([]);

    const key = await newKey(id);
    expect((await list().expect(200)).body).toEqual([
      { cameraId: id, stall: 'A-01', name: 'A-01 cam', key },
    ]);
    // The key it hands out works for the pipeline.
    await h.http().post('/ingest/heartbeat').set('x-api-key', key).send({ person: false }).expect(204);
    // Admins never see it again.
    const stalls = await h.http().get('/admin/stalls').set(bearer(admin)).expect(200);
    expect(JSON.stringify(stalls.body)).not.toContain(key);

    // A new key replaces it; a revoked one is gone.
    const next = await newKey(id);
    expect((await list().expect(200)).body.map((c: { key: string }) => c.key)).toEqual([next]);
    await h.http().delete(`/admin/cameras/${id}/key`).set(bearer(admin)).expect(200);
    expect((await list().expect(200)).body).toEqual([]);
  });

  it('leaves out a key sealed under another secret', async () => {
    const id = await camera('moved server');
    await newKey(id);
    await h.prisma.camera.update({ where: { id }, data: { keySealed: 'AAAA.BBBB.CCCC' } });
    expect((await list().expect(200)).body.map((c: { cameraId: string }) => c.cameraId)).not.toContain(id);
  });
});
