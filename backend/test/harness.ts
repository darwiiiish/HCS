import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { hash } from '@node-rs/argon2';
import { Role } from '@prisma/client';
import { AddressInfo } from 'node:net';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { setupApp } from '../src/setup-app';

export interface Harness {
  app: INestApplication;
  prisma: PrismaService;
  http: () => ReturnType<typeof request>;
  /** Base URL of the listening server, for socket clients. */
  url: string;
  close: () => Promise<void>;
}

/** Boots the real app on a free port against the (wiped) test database. */
export async function startApp(): Promise<Harness> {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  const app = moduleRef.createNestApplication();
  setupApp(app);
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
    `TRUNCATE horse_events, daily_reports, horse_stall_stays, vision_sources,
       cameras, horses, stalls, refresh_tokens, users CASCADE`,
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
