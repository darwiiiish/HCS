import { ConfigService } from '@nestjs/config';
import { AppConfig } from './app-config';

function configWith(env: Record<string, string>): AppConfig {
  return new AppConfig(new ConfigService({ JWT_ACCESS_SECRET: 'x', ...env }));
}

describe('AppConfig', () => {
  it('takes a setting compose passes through empty as unset', () => {
    const config = configWith({ SMTP_PORT: '', SMTP_HOST: '' });
    expect(config.smtpPort).toBe(587);
    expect(config.smtpHost).toBe('smtp-relay.brevo.com');
    expect(() => config.onModuleInit()).not.toThrow();
  });

  it('needs the relay login once email is switched on', () => {
    expect(() => configWith({ MAIL_FROM: 'HCS@horsecaresolutions.com' }).onModuleInit()).toThrow(
      'SMTP_USER and SMTP_PASSWORD are required when MAIL_FROM is set',
    );
    const on = configWith({ MAIL_FROM: 'HCS@horsecaresolutions.com', SMTP_USER: 'u', SMTP_PASSWORD: 'p', SMTP_PORT: '' });
    expect(() => on.onModuleInit()).not.toThrow();
  });

  it('refuses a short webhook token', () => {
    expect(() => configWith({ MAIL_WEBHOOK_TOKEN: 'short' }).onModuleInit()).toThrow('MAIL_WEBHOOK_TOKEN');
  });

  describe('the signing secret', () => {
    const before = process.env.NODE_ENV;
    afterEach(() => {
      process.env.NODE_ENV = before;
    });

    it('may not be the public placeholder in production', () => {
      process.env.NODE_ENV = 'production';
      expect(() => configWith({ JWT_ACCESS_SECRET: 'change-me' }).onModuleInit()).toThrow('placeholder');
      expect(() => configWith({ JWT_ACCESS_SECRET: ' Change-Me ' }).onModuleInit()).toThrow('placeholder');
    });

    it('is accepted when it is a real one, and the placeholder only matters in production', () => {
      process.env.NODE_ENV = 'production';
      expect(() => configWith({ JWT_ACCESS_SECRET: 'k'.repeat(64) }).onModuleInit()).not.toThrow();
      process.env.NODE_ENV = 'test';
      expect(() => configWith({ JWT_ACCESS_SECRET: 'change-me' }).onModuleInit()).not.toThrow();
    });
  });
});
