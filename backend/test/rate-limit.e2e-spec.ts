import { bearer, createUser, Harness, login, startApp } from './harness';

/**
 * Members on one mobile network share an IP address; each must still get
 * their own limit. A small limit keeps the test quick.
 */
describe('rate limits', () => {
  let h: Harness;
  const previous = process.env.RATE_LIMIT_PER_MINUTE;

  beforeAll(async () => {
    process.env.RATE_LIMIT_PER_MINUTE = '5';
    h = await startApp();
    await createUser(h.prisma, 'first@club.test');
    await createUser(h.prisma, 'second@club.test');
  });
  afterAll(async () => {
    process.env.RATE_LIMIT_PER_MINUTE = previous;
    await h.close();
  });

  it('counts each signed-in member separately, from the same address', async () => {
    const first = await login(h, 'first@club.test');
    const second = await login(h, 'second@club.test');

    for (let i = 0; i < 5; i++) {
      await h.http().get('/me').set(bearer(first.accessToken)).expect(200);
    }
    await h.http().get('/me').set(bearer(first.accessToken)).expect(429);

    // Same address, different member: unaffected.
    await h.http().get('/me').set(bearer(second.accessToken)).expect(200);
  });

  it('slows password guessing per account, without locking out others', async () => {
    const guess = { email: 'victim@club.test', password: 'wrong-password' };
    for (let i = 0; i < 10; i++) {
      await h.http().post('/auth/login').send(guess).expect(401);
    }
    await h.http().post('/auth/login').send(guess).expect(429);

    // Another account from the same address still signs in.
    await h
      .http()
      .post('/auth/login')
      .send({ email: 'second@club.test', password: 'password123' })
      .expect(200);
  });
});
