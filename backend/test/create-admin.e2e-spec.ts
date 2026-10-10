import { Role } from '@prisma/client';
import { createAdmin } from '../src/cli/create-admin';
import { createUser, Harness, login, startApp } from './harness';

/** The first-admin command a fresh deployment is set up with. */
describe('create-admin', () => {
  let h: Harness;

  beforeAll(async () => {
    h = await startApp();
  });
  afterAll(() => h.close());

  it('creates an admin who can sign in to the admin website', async () => {
    const outcome = await createAdmin(h.prisma, {
      email: ' Boss@Club.test ',
      password: 'a-long-password',
      fullName: 'The Boss',
    });
    expect(outcome).toBe('created');
    await h
      .http()
      .post('/auth/admin/login')
      .send({ email: 'boss@club.test', password: 'a-long-password' })
      .expect(200);
  });

  it('leaves an existing account alone', async () => {
    const outcome = await createAdmin(h.prisma, {
      email: 'boss@club.test',
      password: 'another-password',
      fullName: 'Someone',
    });
    expect(outcome).toBe('exists');
    await h
      .http()
      .post('/auth/admin/login')
      .send({ email: 'boss@club.test', password: 'a-long-password' })
      .expect(200);
  });

  it('with --reset-password, replaces the password and ends old sessions', async () => {
    await createUser(h.prisma, 'locked@club.test', Role.member);
    const before = await login(h, 'locked@club.test');
    await h.prisma.user.update({ where: { email: 'locked@club.test' }, data: { isActive: false } });

    const outcome = await createAdmin(
      h.prisma,
      { email: 'locked@club.test', password: 'brand-new-password', fullName: '' },
      { resetPassword: true },
    );
    expect(outcome).toBe('reset');
    const user = await h.prisma.user.findUniqueOrThrow({ where: { email: 'locked@club.test' } });
    expect(user).toMatchObject({ role: Role.admin, isActive: true });

    // The session from before the reset is over; the new password works.
    await h.http().post('/auth/refresh').send({ refreshToken: before.refreshToken }).expect(401);
    await login(h, 'locked@club.test', 'brand-new-password');
  });

  it('refuses a short password', async () => {
    await expect(
      createAdmin(h.prisma, { email: 'x@club.test', password: 'short', fullName: 'X' }),
    ).rejects.toThrow(/at least 8/);
  });
});
