import { Role } from '@prisma/client';
import { bearer, createUser, Harness, login, startApp } from './harness';

describe('membership plan', () => {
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

  const setPlan = (plan: string) =>
    h.http().patch(`/admin/users/${alice.id}`).set(bearer(admin)).send({ plan });

  it('starts every member on the Caring Plan', async () => {
    const me = await h.http().get('/me').set(bearer(alice.token)).expect(200);
    expect(me.body).toMatchObject({ plan: 'caring' });
  });

  it('lets an admin move a member between the two plans', async () => {
    const moved = await setPlan('diagnosing').expect(200);
    expect(moved.body).toMatchObject({ plan: 'diagnosing' });

    // The member's own profile and the admin's list both say so.
    const me = await h.http().get('/me').set(bearer(alice.token)).expect(200);
    expect(me.body).toMatchObject({ plan: 'diagnosing' });
    const list = await h.http().get('/admin/users').set(bearer(admin)).expect(200);
    expect(list.body.find((u: { id: string }) => u.id === alice.id)).toMatchObject({
      plan: 'diagnosing',
    });

    await setPlan('caring').expect(200);
  });

  it('leaves the plan alone when an edit does not name one', async () => {
    await setPlan('diagnosing').expect(200);
    const renamed = await h
      .http()
      .patch(`/admin/users/${alice.id}`)
      .set(bearer(admin))
      .send({ fullName: 'Alice B' })
      .expect(200);
    expect(renamed.body).toMatchObject({ fullName: 'Alice B', plan: 'diagnosing' });
  });

  it('gives a new member the plan the admin picks, or the Caring Plan', async () => {
    const create = (body: object) =>
      h
        .http()
        .post('/admin/users')
        .set(bearer(admin))
        .send({ fullName: 'New', password: 'password123', ...body });

    const picked = await create({ email: 'bo@club.test', plan: 'diagnosing' }).expect(201);
    expect(picked.body).toMatchObject({ plan: 'diagnosing' });
    const plain = await create({ email: 'cy@club.test' }).expect(201);
    expect(plain.body).toMatchObject({ plan: 'caring' });
  });

  it('refuses a plan that does not exist, and a member changing their own', async () => {
    await setPlan('premium').expect(400);
    await h
      .http()
      .patch(`/admin/users/${alice.id}`)
      .set(bearer(alice.token))
      .send({ plan: 'diagnosing' })
      .expect(403);
  });
});
