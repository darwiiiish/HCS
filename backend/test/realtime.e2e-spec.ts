import { Role } from '@prisma/client';
import { io, Socket } from 'socket.io-client';
import { bearer, createUser, Harness, login, startApp } from './harness';

function connect(url: string, token: string): Promise<Socket> {
  return new Promise((resolve, reject) => {
    const socket = io(url, { auth: { token }, transports: ['websocket'], reconnection: false });
    socket.once('connect', () => resolve(socket));
    socket.once('connect_error', reject);
  });
}

function next(socket: Socket, event: string): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`no ${event}`)), 5000);
    socket.once(event, (payload: unknown) => {
      clearTimeout(timer);
      resolve(payload);
    });
  });
}

describe('real-time', () => {
  let h: Harness;
  let admin: string;
  let memberId: string;
  let memberToken: string;
  const sockets: Socket[] = [];

  beforeAll(async () => {
    h = await startApp();
    await createUser(h.prisma, 'admin@club.test', Role.admin);
    memberId = (await createUser(h.prisma, 'rider@club.test')).id;
    admin = (
      await h
        .http()
        .post('/auth/admin/login')
        .send({ email: 'admin@club.test', password: 'password123' })
    ).body.accessToken;
    memberToken = (await login(h, 'rider@club.test')).accessToken;
  });
  afterAll(async () => {
    sockets.forEach((s) => s.close());
    await h.close();
  });

  it('drops a socket without a valid token', async () => {
    const socket = io(h.url, { auth: { token: 'nope' }, transports: ['websocket'], reconnection: false });
    sockets.push(socket);
    await next(socket, 'disconnect');
  });

  it("tells the member's app when a horse is assigned to them", async () => {
    const socket = await connect(h.url, memberToken);
    sockets.push(socket);
    const changed = next(socket, 'stable.changed');
    await h
      .http()
      .post('/admin/horses')
      .set(bearer(admin))
      .send({
        name: 'Qasim',
        breed: 'Arabian',
        birthYear: 2015,
        heightHands: 15,
        discipline: 'Show',
        coat: 'Bay',
        coatPreset: 'bay',
        ownerId: memberId,
      })
      .expect(201);
    await expect(changed).resolves.toEqual({});
  });

  it("tells the member's app when an admin changes their languages", async () => {
    const socket = await connect(h.url, memberToken);
    sockets.push(socket);
    const changed = next(socket, 'profile.changed');
    await h
      .http()
      .patch(`/admin/users/${memberId}`)
      .set(bearer(admin))
      .send({ languages: ['en', 'ar'] })
      .expect(200);
    await expect(changed).resolves.toEqual({});
  });

  it('signs the member out when they are deactivated', async () => {
    const socket = await connect(h.url, memberToken);
    sockets.push(socket);
    const revoked = next(socket, 'session.revoked');
    await h
      .http()
      .patch(`/admin/users/${memberId}`)
      .set(bearer(admin))
      .send({ isActive: false })
      .expect(200);
    await expect(revoked).resolves.toEqual({});
  });
});
