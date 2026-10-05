import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/** Typed, validated access to the environment (see .env.example). */
@Injectable()
export class AppConfig {
  constructor(private readonly config: ConfigService) {}

  get port(): number {
    return Number(this.config.get('PORT') ?? 3000);
  }

  get jwtAccessSecret(): string {
    return this.required('JWT_ACCESS_SECRET');
  }

  get jwtAccessTtlSeconds(): number {
    return Number(this.config.get('JWT_ACCESS_TTL_SECONDS') ?? 900);
  }

  get refreshTtlDays(): number {
    return Number(this.config.get('REFRESH_TTL_DAYS') ?? 30);
  }

  get corsOrigins(): string[] {
    return (this.config.get<string>('CORS_ORIGINS') ?? '')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean);
  }

  /**
   * Whether any http://localhost:<port> origin may call the API from a
   * browser, for dev servers on whatever port they pick. Defaults to on
   * outside production.
   */
  get corsAllowLocalhost(): boolean {
    const value = this.config.get<string>('CORS_ALLOW_LOCALHOST');
    if (value !== undefined) return value === 'true';
    return process.env.NODE_ENV !== 'production';
  }

  /**
   * Shared with the media relay: it proves the relay's own requests (the
   * camera's RTSP address, its republishing of the feed) to the API.
   */
  get mediaSecret(): string {
    return this.required('MEDIA_SECRET');
  }

  /** How long a ticket to watch a camera lasts, in seconds. */
  get streamTicketTtlSeconds(): number {
    return Number(this.config.get('STREAM_TICKET_TTL_SECONDS') ?? 4 * 60 * 60);
  }

  get clubTimezone(): string {
    return this.config.get<string>('CLUB_TIMEZONE') ?? 'UTC';
  }

  get ingestMinConfidence(): number {
    return Number(this.config.get('INGEST_MIN_CONFIDENCE') ?? 0.5);
  }

  private required(key: string): string {
    const value = this.config.get<string>(key);
    if (!value) throw new Error(`Missing required environment variable ${key}`);
    return value;
  }
}
