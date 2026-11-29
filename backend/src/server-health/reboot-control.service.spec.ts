import { ConflictException, ServiceUnavailableException } from '@nestjs/common';
import { mkdtemp, rm } from 'node:fs/promises';
import { createServer, Server } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { AppConfig } from '../core/app-config';
import { RebootControlService } from './reboot-control.service';

describe('Reboot control socket client', () => {
  let directory: string;
  let server: Server;
  let control: RebootControlService;
  let code: number;
  let reply: object;
  const received: { method?: string; path?: string; body: string }[] = [];

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'hcs-control-'));
    const socket = join(directory, 'control.sock');
    code = 200;
    reply = { available: true, required: true, pending: false, bootId: 'test-boot' };
    received.length = 0;
    server = createServer((req, res) => {
      let body = '';
      req.on('data', (chunk) => body += chunk);
      req.on('end', () => {
        received.push({ method: req.method, path: req.url, body });
        res.writeHead(code, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(reply));
      });
    });
    await new Promise<void>((resolve) => server.listen(socket, resolve));
    control = new RebootControlService({ serverControlSocket: socket } as AppConfig);
  });
  afterEach(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await rm(directory, { recursive: true, force: true });
  });

  it('checks status without sending a reboot', async () => {
    expect(await control.status()).toEqual(reply);
    expect(received).toEqual([{ method: 'GET', path: '/status', body: '' }]);
  });
  it('sends only the fixed action and confirmation', async () => {
    code = 202;
    reply = { available: true, required: true, pending: true, bootId: 'test-boot' };
    expect(await control.reboot('admin-id')).toEqual(reply);
    expect(received).toEqual([{ method: 'POST', path: '/reboot', body: '{"confirm":true}' }]);
  });
  it('returns a conflict when the host no longer needs a reboot', async () => {
    code = 409;
    await expect(control.reboot('admin-id')).rejects.toBeInstanceOf(ConflictException);
  });
  it('handles unavailable and malformed control responses without claiming success', async () => {
    code = 503;
    expect(await control.status()).toEqual({ available: false });
    await expect(control.reboot('admin-id')).rejects.toBeInstanceOf(ServiceUnavailableException);
    code = 200;
    reply = { unexpected: true };
    expect(await control.status()).toEqual({ available: false });
    await expect(control.reboot('admin-id')).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
});
