import { Role } from '@prisma/client';
import { UsersService } from '../src/users/users.service';
import { bearer, createUser, Harness, login, startApp } from './harness';

describe('a member deletes their own account', () => {
  let h: Harness;

  beforeAll(async () => {
    h = await startApp();
  });
  afterAll(() => h.close());

  const remove = (token: string, password: string) =>
    h.http().delete('/me').set(bearer(token)).send({ password });

  it('needs their password, and a wrong one is not a lost session', async () => {
    await createUser(h.prisma, 'wrong@club.test');
    const { accessToken } = await login(h, 'wrong@club.test');
    await remove(accessToken, 'not-it').expect(403);
    await h.http().delete('/me').set(bearer(accessToken)).send({}).expect(400);
    await h.http().get('/me').set(bearer(accessToken)).expect(200);
  });

  it('keeps the account, deactivated and marked deleted, with its horses and chat', async () => {
    const bob = await createUser(h.prisma, 'bob@club.test');
    const horse = await h.prisma.horse.create({
      data: {
        name: 'Comet',
        ownerId: bob.id,
        breed: 'Arabian',
        birthYear: 2015,
        heightHands: 15.2,
        discipline: 'Endurance',
        coatLabel: 'Chestnut',
        coatPreset: 'chestnut',
      },
    });
    const { accessToken, refreshToken } = await login(h, 'bob@club.test');
    await h
      .http()
      .post('/me/support')
      .set(bearer(accessToken))
      .send({ message: 'Hello' })
      .expect(201);

    await remove(accessToken, 'password123').expect(204);

    const kept = await h.prisma.user.findUniqueOrThrow({ where: { id: bob.id } });
    expect(kept.isActive).toBe(false);
    expect(kept.deletedAt).toBeInstanceOf(Date);
    expect(await h.prisma.conversation.count({ where: { contactEmail: 'bob@club.test' } })).toBe(1);
    expect((await h.prisma.horse.findUniqueOrThrow({ where: { id: horse.id } })).ownerId).toBe(bob.id);
    await h.http().post('/auth/refresh').send({ refreshToken }).expect(401);
    await h.http().get('/me').set(bearer(accessToken)).expect(401);
    await h
      .http()
      .post('/auth/login')
      .send({ email: 'bob@club.test', password: 'password123' })
      .expect(401);
  });

  it('gives three tries, then holds deleting back for an hour, and so on', async () => {
    const carol = await createUser(h.prisma, 'carol@club.test');
    const { accessToken } = await login(h, 'carol@club.test');

    expect((await remove(accessToken, 'nope').expect(403)).body.attemptsLeft).toBe(2);
    expect((await remove(accessToken, 'nope').expect(403)).body.attemptsLeft).toBe(1);
    const locked = (await remove(accessToken, 'nope').expect(429)).body;
    const until = new Date(locked.lockedUntil).getTime();
    expect(until - Date.now()).toBeGreaterThan(59 * 60 * 1000);
    // Timed by the database's clock, which may run a little ahead of this one.
    expect(until - Date.now()).toBeLessThanOrEqual(60 * 60 * 1000 + 5000);
    expect(locked.retryAfterSeconds).toBeGreaterThan(59 * 60);

    // Even the right password waits out the hour.
    await remove(accessToken, 'password123').expect(429);
    expect((await h.prisma.user.findUniqueOrThrow({ where: { id: carol.id } })).isActive).toBe(true);

    // The hour is up: three more tries.
    await h.prisma.user.update({
      where: { id: carol.id },
      data: { deleteLockedUntil: new Date(Date.now() - 1000) },
    });
    expect((await remove(accessToken, 'nope').expect(403)).body.attemptsLeft).toBe(2);
    await remove(accessToken, 'password123').expect(204);
    const gone = await h.prisma.user.findUniqueOrThrow({ where: { id: carol.id } });
    expect(gone.deletedAt).toBeInstanceOf(Date);
    expect(gone.deleteAttempts).toBe(0);
  });

  it('counts wrong passwords sent at once one by one', async () => {
    const fay = await createUser(h.prisma, 'fay@club.test');
    const { accessToken } = await login(h, 'fay@club.test');
    const codes = (
      await Promise.all(Array.from({ length: 5 }, () => remove(accessToken, 'nope')))
    )
      .map((res) => res.status)
      .sort();
    expect(codes).toEqual([403, 403, 429, 429, 429]);
    const held = await h.prisma.user.findUniqueOrThrow({ where: { id: fay.id } });
    expect(held.deleteAttempts).toBe(0);
    expect(held.deleteLockedUntil!.getTime()).toBeGreaterThan(Date.now() + 59 * 60 * 1000);
  });

  it('lets an admin restore the account, or delete it for good', async () => {
    await createUser(h.prisma, 'chief@club.test', Role.admin);
    const admin = (
      await h
        .http()
        .post('/auth/admin/login')
        .send({ email: 'chief@club.test', password: 'password123' })
        .expect(200)
    ).body.accessToken as string;

    const dan = await createUser(h.prisma, 'dan@club.test');
    await remove((await login(h, 'dan@club.test')).accessToken, 'password123').expect(204);
    const listed = (await h.http().get('/admin/users').set(bearer(admin)).expect(200)).body;
    expect(listed.find((u: { id: string }) => u.id === dan.id).deletedAt).toBeTruthy();

    const restored = (
      await h
        .http()
        .patch(`/admin/users/${dan.id}`)
        .set(bearer(admin))
        .send({ isActive: true })
        .expect(200)
    ).body;
    expect(restored).toMatchObject({ isActive: true, deletedAt: null });
    await login(h, 'dan@club.test');

    const erin = await createUser(h.prisma, 'erin@club.test');
    const erinToken = (await login(h, 'erin@club.test')).accessToken;
    await h.http().post('/me/support').set(bearer(erinToken)).send({ message: 'Hi' }).expect(201);
    await remove(erinToken, 'password123').expect(204);
    await h.http().delete(`/admin/users/${erin.id}`).set(bearer(admin)).expect(204);
    expect(await h.prisma.user.findUnique({ where: { id: erin.id } })).toBeNull();
    expect(await h.prisma.conversation.count({ where: { contactEmail: 'erin@club.test' } })).toBe(0);
  });

  it('keeps a deleted account 10 days, then deletes it for good', async () => {
    const day = 24 * 60 * 60 * 1000;
    const fresh = await createUser(h.prisma, 'fresh@club.test');
    await remove((await login(h, 'fresh@club.test')).accessToken, 'password123').expect(204);
    const due = await createUser(h.prisma, 'due@club.test');
    const dueToken = (await login(h, 'due@club.test')).accessToken;
    await h.http().post('/me/support').set(bearer(dueToken)).send({ message: 'Hi' }).expect(201);
    await remove(dueToken, 'password123').expect(204);
    const deletedAt = new Date(Date.now() - 10 * day - 60_000);
    await h.prisma.user.update({ where: { id: due.id }, data: { deletedAt } });
    const kept = await createUser(h.prisma, 'kept@club.test');

    const users = h.app.get(UsersService);
    const listed = (await users.get(due.id)).purgeAt!;
    expect(listed.getTime() - deletedAt.getTime()).toBe(10 * day);

    expect(await users.purgeDeleted()).toBe(1);
    expect(await h.prisma.user.findUnique({ where: { id: due.id } })).toBeNull();
    expect(await h.prisma.conversation.count({ where: { contactEmail: 'due@club.test' } })).toBe(0);
    expect(await h.prisma.user.findUnique({ where: { id: fresh.id } })).not.toBeNull();
    expect(await h.prisma.user.findUnique({ where: { id: kept.id } })).not.toBeNull();
    expect((await users.get(kept.id)).purgeAt).toBeNull();
  });

  it('leaves admins to the admin website', async () => {
    await createUser(h.prisma, 'boss@club.test', Role.admin);
    const { accessToken } = (
      await h
        .http()
        .post('/auth/admin/login')
        .send({ email: 'boss@club.test', password: 'password123' })
        .expect(200)
    ).body;
    await remove(accessToken, 'password123').expect(400);
  });
});
