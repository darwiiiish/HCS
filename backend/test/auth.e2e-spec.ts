import { Role } from '@prisma/client';
import { bearer, createUser, Harness, login, startApp } from './harness';

describe('auth', () => {
  let h: Harness;

  beforeAll(async () => {
    h = await startApp();
    await createUser(h.prisma, 'admin@club.test', Role.admin);
    await createUser(h.prisma, 'rider@club.test');
  });
  afterAll(() => h.close());

  it('signs a member in and reads /me', async () => {
    const session = await login(h, 'Rider@Club.test');
    const me = await h.http().get('/me').set(bearer(session.accessToken)).expect(200);
    expect(me.body).toMatchObject({ email: 'rider@club.test', role: 'member' });
    expect(me.body.passwordHash).toBeUndefined();
  });

  it('refuses a wrong password and unauthenticated reads', async () => {
    await h.http().post('/auth/login').send({ email: 'rider@club.test', password: 'nope' }).expect(401);
    await h.http().get('/me').expect(401);
  });

  it('keeps members out of the admin login and admin routes', async () => {
    await h
      .http()
      .post('/auth/admin/login')
      .send({ email: 'rider@club.test', password: 'password123' })
      .expect(401);
    const session = await login(h, 'rider@club.test');
    await h.http().get('/admin/users').set(bearer(session.accessToken)).expect(403);
  });

  it('rotates refresh tokens and treats a reused one as stolen', async () => {
    const first = await login(h, 'rider@club.test');
    const second = await h
      .http()
      .post('/auth/refresh')
      .send({ refreshToken: first.refreshToken })
      .expect(200);
    expect(second.body.refreshToken).not.toEqual(first.refreshToken);

    // Replaying the used token ends every session, the fresh one included.
    await h.http().post('/auth/refresh').send({ refreshToken: first.refreshToken }).expect(401);
    await h
      .http()
      .post('/auth/refresh')
      .send({ refreshToken: second.body.refreshToken })
      .expect(401);
  });

  it('cuts a deactivated member off at once', async () => {
    const admin = await h
      .http()
      .post('/auth/admin/login')
      .send({ email: 'admin@club.test', password: 'password123' })
      .expect(200);
    const member = await login(h, 'rider@club.test');
    const rider = await h.prisma.user.findUniqueOrThrow({ where: { email: 'rider@club.test' } });

    await h
      .http()
      .patch(`/admin/users/${rider.id}`)
      .set(bearer(admin.body.accessToken))
      .send({ isActive: false })
      .expect(200);

    await h.http().get('/me').set(bearer(member.accessToken)).expect(401);
    await h.http().post('/auth/refresh').send({ refreshToken: member.refreshToken }).expect(401);
  });
});
