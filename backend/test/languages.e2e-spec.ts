import { Role } from '@prisma/client';
import { bearer, createUser, Harness, login, startApp } from './harness';

describe('languages', () => {
  let h: Harness;
  let admin: string;
  let alice: { id: string; token: string };

  beforeAll(async () => {
    h = await startApp();
    await createUser(h.prisma, 'admin@club.test', Role.admin);
    const a = await createUser(h.prisma, 'alice@club.test');
    admin = (
      await h
        .http()
        .post('/auth/admin/login')
        .send({ email: 'admin@club.test', password: 'password123' })
    ).body.accessToken;
    alice = { id: a.id, token: (await login(h, 'alice@club.test')).accessToken };
  });
  afterAll(() => h.close());

  const allow = (languages: string[]) =>
    h
      .http()
      .patch(`/admin/users/${alice.id}`)
      .set(bearer(admin))
      .send({ languages });
  const pick = (language: string) =>
    h
      .http()
      .patch('/me/language')
      .set(bearer(alice.token))
      .send({ language });

  it('starts every member on English alone', async () => {
    const me = await h.http().get('/me').set(bearer(alice.token)).expect(200);
    expect(me.body).toMatchObject({ languages: ['en'], language: 'en' });
  });

  it('lets a member pick only a language an admin allows them', async () => {
    await pick('ar').expect(400);

    const allowed = await allow(['he', 'ar', 'en']).expect(200);
    // Kept in one order whatever order the admin sent.
    expect(allowed.body.languages).toEqual(['en', 'ar', 'he']);

    const picked = await pick('ar').expect(200);
    expect(picked.body).toMatchObject({ language: 'ar' });
    await pick('fr').expect(400);
  });

  it('moves a member off a language the admin takes away', async () => {
    await allow(['en', 'ar', 'he']).expect(200);
    await pick('he').expect(200);

    // Hebrew stays while it is still allowed...
    const kept = await allow(['ar', 'he']).expect(200);
    expect(kept.body).toMatchObject({ languages: ['ar', 'he'], language: 'he' });

    // ...and goes when it is not, onto the first one left.
    const moved = await allow(['ar']).expect(200);
    expect(moved.body).toMatchObject({ languages: ['ar'], language: 'ar' });
  });

  it('never leaves a member without a language', async () => {
    await allow([]).expect(400);
    await allow(['xx']).expect(400);
  });

  it('sends the languages with the session', async () => {
    await allow(['en', 'he']).expect(200);
    const session = await h
      .http()
      .post('/auth/login')
      .send({ email: 'alice@club.test', password: 'password123' })
      .expect(200);
    expect(session.body.user).toMatchObject({ languages: ['en', 'he'] });
  });

  it('creates a member with the languages the admin gives them', async () => {
    const created = await h
      .http()
      .post('/admin/users')
      .set(bearer(admin))
      .send({
        email: 'carol@club.test',
        fullName: 'Carol',
        password: 'password123',
        languages: ['he', 'ar'],
      })
      .expect(201);
    // Without English, the member starts on the first language allowed.
    expect(created.body).toMatchObject({ languages: ['ar', 'he'], language: 'ar' });
  });
});
