import { INestApplication } from '@nestjs/common';
import { Test, TestingModuleBuilder } from '@nestjs/testing';
import { hash } from '@node-rs/argon2';
import { Role } from '@prisma/client';
import { AddressInfo } from 'node:net';
import { io, Socket } from 'socket.io-client';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/core/prisma.service';
import { setupApp } from '../src/setup-app';

export interface Harness {
  app: INestApplication;
  prisma: PrismaService;
  http: () => ReturnType<typeof request>;
  /** Base URL of the listening server, for socket clients. */
  url: string;
  close: () => Promise<void>;
}

/**
 * Boots the real app on a free port against the (wiped) test database.
 * [configure] can swap providers for fakes (e.g. the mail transport).
 */
export async function startApp(
  configure: (builder: TestingModuleBuilder) => TestingModuleBuilder = (builder) => builder,
): Promise<Harness> {
  const moduleRef = await configure(
    Test.createTestingModule({ imports: [AppModule] }),
  ).compile();
  const app = moduleRef.createNestApplication();
  await setupApp(app);
  await app.listen(0, '127.0.0.1');
  const prisma = app.get(PrismaService);
  await wipe(prisma);
  const { port } = app.getHttpServer().address() as AddressInfo;
  return {
    app,
    prisma,
    http: () => request(app.getHttpServer()),
    url: `http://127.0.0.1:${port}`,
    close: () => app.close(),
  };
}

export async function wipe(prisma: PrismaService): Promise<void> {
  await prisma.$executeRawUnsafe(
    `TRUNCATE horse_events, daily_reports, horse_stall_stays,
       cameras, horses, stalls, refresh_tokens, users,
       conversations, messages, outbox_jobs, email_events, job_leases,
       vital_settings, vital_sources CASCADE`,
  );
}

export async function createUser(
  prisma: PrismaService,
  email: string,
  role: Role = Role.member,
  password = 'password123',
) {
  return prisma.user.create({
    data: {
      email,
      fullName: email.split('@')[0],
      role,
      passwordHash: await hash(password),
    },
  });
}

/** Signs in and returns the session body. */
export async function login(h: Harness, email: string, password = 'password123') {
  const res = await h.http().post('/auth/login').send({ email, password }).expect(200);
  return res.body as { accessToken: string; refreshToken: string };
}

export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

/** A signed-in Socket.IO connection to the app under test. */
export function connect(url: string, token: string): Promise<Socket> {
  return new Promise((resolve, reject) => {
    const socket = io(url, { auth: { token }, transports: ['websocket'], reconnection: false });
    socket.once('connect', () => resolve(socket));
    socket.once('connect_error', reject);
  });
}

/** The next [event] on [socket], or a failure after five seconds. */
export function next(socket: Socket, event: string): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`no ${event}`)), 5000);
    socket.once(event, (payload: unknown) => {
      clearTimeout(timer);
      resolve(payload);
    });
  });
}
