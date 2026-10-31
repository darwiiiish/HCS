import { Role } from '@prisma/client';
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

  it('deletes the account and its support chat, and leaves the horses unassigned', async () => {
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

    expect(await h.prisma.user.findUnique({ where: { id: bob.id } })).toBeNull();
    expect(await h.prisma.conversation.count({ where: { contactEmail: 'bob@club.test' } })).toBe(0);
    const kept = await h.prisma.horse.findUniqueOrThrow({ where: { id: horse.id } });
    expect(kept.ownerId).toBeNull();
    await h.http().post('/auth/refresh').send({ refreshToken }).expect(401);
    await h
      .http()
      .post('/auth/login')
      .send({ email: 'bob@club.test', password: 'password123' })
      .expect(401);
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
