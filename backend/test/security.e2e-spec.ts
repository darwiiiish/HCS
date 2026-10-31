import { Role } from '@prisma/client';
import { createHmac } from 'node:crypto';
import { io } from 'socket.io-client';
import { bearer, connect, createUser, Harness, login, next, startApp } from './harness';

/**
 * What a hostile caller can and cannot do: forged and borrowed tokens, routes
 * they should not reach, other members' data, and input meant to break the
 * API. Every test is an attack that must fail.
 */

const b64 = (value: object | string) =>
  Buffer.from(typeof value === 'string' ? value : JSON.stringify(value)).toString('base64url');

/** A JWT signed (or not) the way an attacker would. */
function forge(payload: object, secret: string | null, alg = 'HS256'): string {
  const head = b64({ alg, typ: 'JWT' });
  const body = b64(payload);
  const signature = secret ? createHmac('sha256', secret).update(`${head}.${body}`).digest('base64url') : '';
  return `${head}.${body}.${signature}`;
}

const UUID = '3f1c2b7e-9a4d-4c55-8d27-5b0c1f6a9e10';

describe('security', () => {
  let h: Harness;
  let admin: { id: string; token: string };
  let alice: { id: string; token: string; refresh: string };
  let bob: { id: string; token: string };

  beforeAll(async () => {
    h = await startApp();
    const a = await createUser(h.prisma, 'admin@club.test', Role.admin);
    const al = await createUser(h.prisma, 'alice@club.test');
    const bo = await createUser(h.prisma, 'bob@club.test');
    const adminSession = (
      await h.http().post('/auth/admin/login').send({ email: 'admin@club.test', password: 'password123' })
    ).body;
    admin = { id: a.id, token: adminSession.accessToken };
    const aliceSession = await login(h, 'alice@club.test');
    alice = { id: al.id, token: aliceSession.accessToken, refresh: aliceSession.refreshToken };
    bob = { id: bo.id, token: (await login(h, 'bob@club.test')).accessToken };
  });
  afterAll(() => h.close());

  describe('forged and borrowed tokens', () => {
    const claims = (sub: string, role: Role) => ({
      sub,
      email: 'x@club.test',
      role,
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 3600,
    });

    it.each([
      ['signed with a guessed secret', () => forge(claims(alice.id, Role.admin), 'secret')],
      ['signed with the placeholder from .env.example', () => forge(claims(alice.id, Role.admin), 'change-me')],
      ['with algorithm none and no signature', () => forge(claims(admin.id, Role.admin), null, 'none')],
      ['with algorithm none, any signature', () => `${b64({ alg: 'none', typ: 'JWT' })}.${b64(claims(admin.id, Role.admin))}.AAAA`],
      ['with its payload swapped for an admin one', () => {
        const [head, , signature] = alice.token.split('.');
        return `${head}.${b64(claims(alice.id, Role.admin))}.${signature}`;
      }],
      ['that has expired', () => forge({ ...claims(admin.id, Role.admin), exp: 1 }, 'test-secret')],
      ['that is nonsense', () => 'not.a.jwt'],
      ['that is empty', () => ''],
    ])('refuses a token %s', async (_why, make) => {
      const token = make();
      await h.http().get('/me').set({ Authorization: `Bearer ${token}` }).expect(401);
      await h.http().get('/admin/users').set({ Authorization: `Bearer ${token}` }).expect(401);
    });

    it('refuses a correctly signed token for a member who does not exist', async () => {
      const token = forge(claims(UUID, Role.admin), 'test-secret');
      await h.http().get('/admin/users').set({ Authorization: `Bearer ${token}` }).expect(401);
    });

    it('does not take a refresh token for an access token, or the other way round', async () => {
      await h.http().get('/me').set(bearer(alice.refresh)).expect(401);
      await h.http().post('/auth/refresh').send({ refreshToken: alice.token }).expect(401);
    });

    it('does not take a camera ticket for an access token', async () => {
      // Tickets are signed apart from access tokens (see MediaService).
      const ticket = forge(claims(alice.id, Role.member), 'test-secret:stream-ticket');
      await h.http().get('/me').set({ Authorization: `Bearer ${ticket}` }).expect(401);
    });

    it('does not take any other scheme or a bare token', async () => {
      await h.http().get('/me').set({ Authorization: alice.token }).expect(401);
      await h.http().get('/me').set({ Authorization: `Basic ${alice.token}` }).expect(401);
      await h.http().get('/me').set({ Authorization: `bearer ${alice.token}` }).expect(401);
    });

    it('does not take a token from the query string', async () => {
      await h.http().get(`/me?access_token=${alice.token}&token=${alice.token}`).expect(401);
    });
  });

  describe('routes a member must not reach', () => {
    /** Every route the app registers, as [METHOD, path] with ids filled in. */
    function routes(): [string, string][] {
      const express = h.app.getHttpAdapter().getInstance();
      const stack = (express.router ?? express._router).stack as any[];
      const found: [string, string][] = [];
      for (const layer of stack) {
        if (!layer.route) continue;
        for (const method of Object.keys(layer.route.methods)) {
          found.push([method.toUpperCase(), String(layer.route.path).replace(/:[A-Za-z]+/g, UUID)]);
        }
      }
      return found;
    }

    const call = (method: string, path: string) =>
      (h.http() as any)[method.toLowerCase()](path).send({});

    it('finds the routes to check', () => {
      expect(routes().filter(([, path]) => path.startsWith('/admin')).length).toBeGreaterThan(20);
    });

    it('keeps a member out of every /admin route, and a signed-out caller too', async () => {
      const admin_routes = routes().filter(([, path]) => path.startsWith('/admin'));
      for (const [method, path] of admin_routes) {
        if (method === 'GET' && path.startsWith('/admin/recordings/')) continue;
        const asMember = await call(method, path).set(bearer(alice.token));
        expect([method, path, asMember.status]).toEqual([method, path, 403]);
        const signedOut = await call(method, path);
        expect([method, path, signedOut.status]).toEqual([method, path, 401]);
      }
    });

    it('shuts out a signed-out caller from everything that is not meant to be public', async () => {
      const publicPrefixes = ['/auth', '/health', '/contact', '/mail', '/ingest', '/media', '/recordings', '/faces', '/socket.io', '/app/version'];
      const closed = routes().filter(([, path]) => !publicPrefixes.some((p) => path === p || path.startsWith(`${p}/`)));
      expect(closed.length).toBeGreaterThan(30);
      for (const [method, path] of closed) {
        const res = await call(method, path);
        expect([method, path, res.status]).toEqual([method, path, 401]);
      }
    });

    it('lets the unauthenticated webhooks and pipelines in only with their secret', async () => {
      await h.http().post('/mail/inbound').send({ items: [] }).expect(404); // not set up in tests
      await h.http().get('/ingest/config').expect(401);
      await h.http().get('/ingest/config').set('x-api-key', 'hcs_guess').expect(401);
      await h.http().post('/media/auth').send({ action: 'read', path: `cam/${UUID}` }).expect(401);
      await h.http().post('/media/auth').send({ action: 'api', user: 'x', password: 'x' }).expect(401);
      await h.http().post('/media/auth').send({ action: 'publish', path: `cam/${UUID}` }).expect(401);
    });
  });

  describe("another member's data", () => {
    let bobsHorse: string;
    beforeAll(async () => {
      bobsHorse = (
        await h
          .http()
          .post('/admin/horses')
          .set(bearer(admin.token))
          .send({ name: 'Bob', breed: 'Arabian', birthYear: 2016, heightHands: 15, discipline: 'x', coat: 'Bay', coatPreset: 'bay', ownerId: bob.id })
      ).body.id;
    });

    it.each(['day', 'reports', 'cameras', 'recordings/a.mp4'])("hides Bob's horse's %s from Alice", async (what) => {
      const res = await h.http().get(`/me/horses/${bobsHorse}/${what}`).set(bearer(alice.token));
      expect(res.status).toBe(404);
    });

    it('does not let a member change their own role, status or email through their profile', async () => {
      for (const body of [{ role: 'admin' }, { isActive: false }, { email: 'a@evil.test' }, { language: 'en', role: 'admin' }]) {
        await h.http().patch('/me/language').set(bearer(alice.token)).send(body).expect(400);
      }
      const me = await h.http().get('/me').set(bearer(alice.token)).expect(200);
      expect(me.body).toMatchObject({ role: 'member', isActive: true, email: 'alice@club.test' });
    });

    it('does not show a member the password hash or refresh tokens', async () => {
      const me = JSON.stringify((await h.http().get('/me').set(bearer(alice.token))).body);
      expect(me).not.toMatch(/argon2|passwordHash|refreshToken/i);
      const users = JSON.stringify((await h.http().get('/admin/users').set(bearer(admin.token))).body);
      expect(users).not.toMatch(/argon2|passwordHash/i);
    });

    it('keeps one member out of another’s support chat', async () => {
      await h.http().post('/me/support').set(bearer(bob.token)).send({ message: 'Bob private note' }).expect(201);
      const chat = await h.http().get('/me/support').set(bearer(alice.token)).expect(200);
      expect(JSON.stringify(chat.body)).not.toContain('Bob private note');
    });

    it('lets a member remove only their own phone', async () => {
      await h.http().put('/me/devices').set(bearer(bob.token)).send({ token: 'bobs-phone', platform: 'android' }).expect(204);
      await h.http().delete('/me/devices').set(bearer(alice.token)).send({ token: 'bobs-phone' }).expect(204);
      expect(await h.prisma.pushDevice.count({ where: { token: 'bobs-phone' } })).toBe(1);
    });
  });

  describe('input meant to break things', () => {
    it.each([
      "' OR '1'='1",
      "admin@club.test'; DROP TABLE users;--",
      '{"$ne":null}',
      'a'.repeat(5000),
    ])('answers a sign-in with %s as a refusal, never an error', async (email) => {
      const res = await h.http().post('/auth/login').send({ email, password: 'x' });
      expect([400, 401]).toContain(res.status);
    });

    it('refuses a sign-in whose fields are objects or arrays, not strings', async () => {
      for (const body of [
        { email: { $ne: null }, password: { $ne: null } },
        { email: ['alice@club.test'], password: ['password123'] },
        { email: 'alice@club.test', password: { toString: 'x' } },
      ]) {
        const res = await h.http().post('/auth/login').send(body);
        expect(res.status).toBe(400);
      }
    });

    it('does not tell a real email from a made-up one when signing in', async () => {
      const real = await h.http().post('/auth/login').send({ email: 'alice@club.test', password: 'wrong-password' });
      const fake = await h.http().post('/auth/login').send({ email: 'nobody@club.test', password: 'wrong-password' });
      expect([real.status, real.body.message]).toEqual([fake.status, fake.body.message]);
    });

    it('does not tell a real email from a made-up one when asking for a reset code', async () => {
      const real = await h.http().post('/auth/forgot-password').send({ email: 'bob@club.test' });
      const fake = await h.http().post('/auth/forgot-password').send({ email: 'ghost@club.test' });
      expect([real.status, real.text]).toEqual([fake.status, fake.text]);
    });

    it('refuses unknown fields rather than quietly taking them (mass assignment)', async () => {
      await h
        .http()
        .post('/contact')
        .send({ name: 'x', email: 'x@club.test', subject: 'x', message: 'x', role: 'admin', isActive: true })
        .expect(400);
      await h.http().post('/auth/login').send({ email: 'alice@club.test', password: 'password123', role: 'admin' }).expect(400);
    });

    it('does not read files outside what it serves', async () => {
      for (const path of ['/faces/..%2f..%2fpackage.json', '/faces/%2e%2e%2f%2e%2e%2fpackage.json', '/recordings/..%2f..%2f.env?exp=9999999999&sig=x']) {
        const res = await h.http().get(path);
        expect([400, 401, 404]).toContain(res.status);
        expect(res.text).not.toContain('"name"');
      }
    });

    it('turns away an oversized request instead of reading it', async () => {
      const res = await h
        .http()
        .post('/auth/login')
        .send({ email: 'a@club.test', password: 'x'.repeat(2_000_000) });
      expect(res.status).toBe(413);
    });

    it('does not announce what it runs on', async () => {
      const res = await h.http().get('/health').expect(200);
      expect(res.headers['x-powered-by']).toBeUndefined();
      expect(res.headers['x-content-type-options']).toBe('nosniff');
      expect(res.headers['strict-transport-security']).toBeDefined();
    });

    it('does not let a web page on another site call it with the member’s credentials', async () => {
      const res = await h
        .http()
        .options('/me')
        .set('Origin', 'https://evil.example')
        .set('Access-Control-Request-Method', 'GET');
      expect(res.headers['access-control-allow-origin']).toBeUndefined();
    });

    it('does not leak a stack trace when something goes wrong', async () => {
      const res = await h.http().get('/me/horses/not-a-uuid/day').set(bearer(alice.token));
      expect(res.status).toBe(400);
      expect(res.text).not.toMatch(/node_modules|at \w+ \(/);
    });
  });

  describe('sessions', () => {
    it('ends every session when a stolen refresh token is replayed', async () => {
      const first = await login(h, 'bob@club.test');
      const rotated = (await h.http().post('/auth/refresh').send({ refreshToken: first.refreshToken }).expect(200)).body;
      // The attacker replays the old token: the thief and the owner both lose the session.
      await h.http().post('/auth/refresh').send({ refreshToken: first.refreshToken }).expect(401);
      await h.http().post('/auth/refresh').send({ refreshToken: rotated.refreshToken }).expect(401);
    });

    it('drops a socket without a valid token before it can hear anything', async () => {
      // Dropped just after connecting, never refused up front: apps already on
      // phones rely on that to know to refresh an expired token.
      for (const token of ['garbage', '', forge({ sub: alice.id, role: 'admin' }, 'wrong')]) {
        const socket = io(h.url, { auth: { token }, transports: ['websocket'], reconnection: false });
        let heard = false;
        socket.onAny(() => (heard = true));
        await next(socket, 'disconnect');
        expect(heard).toBe(false);
        expect(socket.connected).toBe(false);
        socket.close();
      }
    });

    it('does not let a member join the admins’ live updates', async () => {
      const socket = await connect(h.url, alice.token).catch(() => null);
      if (!socket) return;
      let heard = false;
      socket.onAny(() => (heard = true));
      await h.http().post('/admin/horses').set(bearer(admin.token)).send({ name: 'Live', breed: 'x', birthYear: 2016, heightHands: 15, discipline: 'x', coat: 'Bay', coatPreset: 'bay' });
      await new Promise((resolve) => setTimeout(resolve, 600));
      socket.close();
      expect(heard).toBe(false);
    });
  });
});
