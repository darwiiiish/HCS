import { ConflictException, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { request } from 'node:http';
import { AppConfig } from '../core/app-config';

export interface RebootStatus {
  available: true;
  required: boolean;
  pending: boolean;
  bootId: string;
}

/** The host exposes only status and a fixed reboot action over a local socket. */
@Injectable()
export class RebootControlService {
  private readonly logger = new Logger(RebootControlService.name);
  constructor(private readonly config: AppConfig) {}

  async status(): Promise<RebootStatus | { available: false }> {
    try {
      return await this.call('GET', '/status');
    } catch {
      return { available: false };
    }
  }

  async reboot(adminId: string): Promise<RebootStatus> {
    try {
      const result = await this.call('POST', '/reboot');
      this.logger.warn(`Server restart requested by admin ${adminId}`);
      return result;
    } catch (error) {
      if (error instanceof ConflictException) throw error;
      this.logger.error(`Server restart control failed: ${(error as Error).message}`);
      throw new ServiceUnavailableException('Restart control is temporarily unavailable. Please try again.');
    }
  }

  private call(method: 'GET' | 'POST', path: '/status' | '/reboot'): Promise<RebootStatus> {
    return new Promise((resolve, reject) => {
      const body = method === 'POST' ? JSON.stringify({ confirm: true }) : undefined;
      const req = request({
        socketPath: this.config.serverControlSocket,
        method,
        path,
        headers: body ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) } : {},
      }, (res) => {
        let text = '';
        res.setEncoding('utf8');
        res.on('data', (chunk: string) => {
          text += chunk;
          if (text.length > 4096) req.destroy(new Error('Restart control response too large'));
        });
        res.on('error', reject);
        res.on('end', () => {
          if (res.statusCode === 409) return reject(new ConflictException('The server does not currently need a restart.'));
          if (!res.statusCode || res.statusCode < 200 || res.statusCode >= 300) return reject(new Error('Restart control did not accept the request'));
          try {
            const result = JSON.parse(text);
            if (result.available !== true || typeof result.required !== 'boolean' || typeof result.pending !== 'boolean' || typeof result.bootId !== 'string') {
              throw new Error('Invalid restart control response');
            }
            resolve(result);
          } catch (error) { reject(error); }
        });
      });
      req.setTimeout(5000, () => req.destroy(new Error('Restart control timed out')));
      req.on('error', reject);
      req.end(body);
    });
  }
}
