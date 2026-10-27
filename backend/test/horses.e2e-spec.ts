import { Role } from '@prisma/client';
import { bearer, createUser, Harness, login, startApp } from './harness';

const horse = (overrides: Record<string, unknown> = {}) => ({
  name: 'Marzouk',
  breed: 'Egyptian Arabian',
  birthYear: 2016,
  heightHands: 15.1,
  discipline: 'Endurance',
  coat: 'Grey',
  coatPreset: 'grey',
  ...overrides,
});

describe('horses', () => {
  let h: Harness;
  let admin: string;
  let alice: { id: string; token: string };
  let bob: { id: string; token: string };

  beforeAll(async () => {
    h = await startApp();
    await createUser(h.prisma, 'admin@club.test', Role.admin);
    const a = await createUser(h.prisma, 'alice@club.test');
    const b = await createUser(h.prisma, 'bob@club.test');
    admin = (
      await h
        .http()
        .post('/auth/admin/login')
        .send({ email: 'admin@club.test', password: 'password123' })
    ).body.accessToken;
    alice = { id: a.id, token: (await login(h, 'alice@club.test')).accessToken };
    bob = { id: b.id, token: (await login(h, 'bob@club.test')).accessToken };
  });
  afterAll(() => h.close());

  const post = (path: string, body: object) =>
    h.http().post(path).set(bearer(admin)).send(body);
  const patch = (path: string, body: object) =>
    h.http().patch(path).set(bearer(admin)).send(body);

  it('gives each member only their own horses, any number of them', async () => {
    await post('/admin/horses', horse({ name: 'One', ownerId: alice.id })).expect(201);
    await post('/admin/horses', horse({ name: 'Two', ownerId: alice.id })).expect(201);
    await post('/admin/horses', horse({ name: 'Three', ownerId: bob.id })).expect(201);
    await post('/admin/horses', horse({ name: 'Nobody' })).expect(201);

    const mine = await h.http().get('/me/horses').set(bearer(alice.token)).expect(200);
    expect(mine.body.map((x: { name: string }) => x.name)).toEqual(['One', 'Two']);
    expect(mine.body[0]).toMatchObject({ coatPreset: 'grey', stall: null });
    expect(mine.body[0]).not.toHaveProperty('status');

    const bobs = await h.http().get('/me/horses').set(bearer(bob.token)).expect(200);
    expect(bobs.body).toHaveLength(1);
  });

  it("hides another member's horse", async () => {
    const theirs = await post('/admin/horses', horse({ ownerId: bob.id })).expect(201);
    await h.http().get(`/me/horses/${theirs.body.id}/day`).set(bearer(alice.token)).expect(404);
    await h.http().get(`/me/horses/${theirs.body.id}/reports`).set(bearer(alice.token)).expect(404);
    await h.http().get(`/me/horses/${theirs.body.id}/day`).set(bearer(bob.token)).expect(200);
  });

  it('hands a horse to a new owner instead of sharing it', async () => {
    const created = await post('/admin/horses', horse({ name: 'Handed', ownerId: alice.id })).expect(201);
    await patch(`/admin/horses/${created.body.id}`, { ownerId: bob.id }).expect(200);

    const alices = await h.http().get('/me/horses').set(bearer(alice.token));
    const bobs = await h.http().get('/me/horses').set(bearer(bob.token));
    expect(alices.body.some((x: { id: string }) => x.id === created.body.id)).toBe(false);
    expect(bobs.body.some((x: { id: string }) => x.id === created.body.id)).toBe(true);
  });

  it('keeps one horse per stall and records each stay', async () => {
    const stall = await post('/admin/stalls', { code: 'A-1' }).expect(201);
    const first = await post('/admin/horses', horse({ name: 'First', stallId: stall.body.id })).expect(201);
    expect(first.body.stall).toMatchObject({ code: 'A-1' });

    await post('/admin/horses', horse({ name: 'Second', stallId: stall.body.id })).expect(409);
    const second = await post('/admin/horses', horse({ name: 'Second' })).expect(201);
    await patch(`/admin/horses/${second.body.id}`, { stallId: stall.body.id }).expect(409);

    // Moving the first horse out frees the stall.
    await patch(`/admin/horses/${first.body.id}`, { stallId: null }).expect(200);
    await patch(`/admin/horses/${second.body.id}`, { stallId: stall.body.id }).expect(200);

    const stays = await h.prisma.horseStallStay.findMany({
      where: { stallId: stall.body.id },
      orderBy: { startedAt: 'asc' },
    });
    expect(stays.map((s) => [s.horseId, s.endedAt === null])).toEqual([
      [first.body.id, false],
      [second.body.id, true],
    ]);

    await h.http().delete(`/admin/stalls/${stall.body.id}`).set(bearer(admin)).expect(409);
  });

  it('validates what an admin sends', async () => {
    await post('/admin/horses', horse({ coatPreset: 'zebra' })).expect(400);
    await post('/admin/horses', horse({ heightHands: 40 })).expect(400);
    await post('/admin/horses', horse({ unknownField: 1 })).expect(400);
    await post('/admin/users', { email: 'x@club.test', fullName: 'X', password: 'short' }).expect(400);
    await post('/admin/users', { email: 'alice@club.test', fullName: 'Dup', password: 'password123' }).expect(409);
  });
});
