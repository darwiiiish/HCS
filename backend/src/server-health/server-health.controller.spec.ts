import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { Role } from '@prisma/client';
import request from 'supertest';
import { AccessGuard } from '../auth/access.guard';
import { TokenService } from '../auth/token.service';
import { RebootControlService } from './reboot-control.service';
import { ServerHealthController } from './server-health.controller';
import { ServerHealthService } from './server-health.service';

describe('Admin server restart access', () => {
  let app: INestApplication;
  const reboot = jest.fn().mockResolvedValue({ available: true, required: true, pending: true, bootId: 'test' });

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [ServerHealthController],
      providers: [
        { provide: ServerHealthService, useValue: { report: jest.fn().mockResolvedValue({}) } },
        { provide: RebootControlService, useValue: { reboot } },
      ],
    }).compile();
    app = module.createNestApplication();
    app.useGlobalGuards(new AccessGuard(app.get(Reflector), {
      authenticate: async (token: string) => ['admin', 'member'].includes(token)
        ? { id: `${token}-id`, email: `${token}@test.local`, role: token === 'admin' ? Role.admin : Role.member }
        : null,
    } as unknown as TokenService));
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.init();
  });
  beforeEach(() => reboot.mockClear());
  afterAll(() => app.close());

  it('rejects unauthenticated and member requests before reaching the restart action', async () => {
    await request(app.getHttpServer()).post('/admin/server-health/reboot').send({ confirm: true }).expect(401);
    await request(app.getHttpServer()).post('/admin/server-health/reboot').auth('member', { type: 'bearer' }).send({ confirm: true }).expect(403);
    expect(reboot).not.toHaveBeenCalled();
  });

  it('requires explicit confirmation and rejects command parameters', async () => {
    for (const body of [{}, { confirm: false }, { confirm: 'true' }, { confirm: 1 }, { confirm: true, command: 'reboot' }]) {
      await request(app.getHttpServer()).post('/admin/server-health/reboot').auth('admin', { type: 'bearer' }).send(body).expect(400);
    }
    expect(reboot).not.toHaveBeenCalled();
  });

  it('accepts the confirmed action from an admin and records their identity', async () => {
    await request(app.getHttpServer()).post('/admin/server-health/reboot').auth('admin', { type: 'bearer' }).send({ confirm: true }).expect(202);
    expect(reboot).toHaveBeenCalledTimes(1);
    expect(reboot).toHaveBeenCalledWith('admin-id');
  });

  it('reading server health never requests a restart', async () => {
    await request(app.getHttpServer()).get('/admin/server-health').auth('admin', { type: 'bearer' }).expect(200);
    expect(reboot).not.toHaveBeenCalled();
  });
});
