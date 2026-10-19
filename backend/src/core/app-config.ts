import { Injectable, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { IANAZone } from 'luxon';
import { DEFAULT_LONG_LIE_MINUTES } from '../days/day-summary';

/**
 * Typed access to the environment (see .env.example), checked once at
 * startup so a bad setting stops the server instead of failing the first
 * request that reads it.
 */
@Injectable()
export class AppConfig implements OnModuleInit {
  constructor(private readonly config: ConfigService) {}

  onModuleInit(): void {
    const problems: string[] = [];
    if (!this.config.get('JWT_ACCESS_SECRET')) {
      problems.push('JWT_ACCESS_SECRET is required');
    }
    if (this.mediaApiUrl && !this.config.get('MEDIA_SECRET')) {
      problems.push('MEDIA_SECRET is required when MEDIA_API_URL is set');
    }
    const positive: [string, number][] = [
      ['PORT', this.port],
      ['JWT_ACCESS_TTL_SECONDS', this.jwtAccessTtlSeconds],
      ['REFRESH_TTL_DAYS', this.refreshTtlDays],
      ['STREAM_TICKET_TTL_SECONDS', this.streamTicketTtlSeconds],
      ['RATE_LIMIT_PER_MINUTE', this.rateLimitPerMinute],
      ['LONG_LIE_MINUTES', this.longLieMinutes],
    ];
    for (const [key, value] of positive) {
      if (!(value > 0)) problems.push(`${key} must be a positive number`);
    }
    if (!(this.ingestMinConfidence >= 0 && this.ingestMinConfidence <= 1)) {
      problems.push('INGEST_MIN_CONFIDENCE must be between 0 and 1');
    }
    problems.push(...this.mailProblems());
    if (!IANAZone.isValidZone(this.clubTimezone)) {
      problems.push(`CLUB_TIMEZONE "${this.clubTimezone}" is not an IANA timezone`);
    }
    if (problems.length) {
      throw new Error(`Invalid environment:\n  - ${problems.join('\n  - ')}`);
    }
  }

  get port(): number {
    return this.number('PORT', 3000);
  }

  get jwtAccessSecret(): string {
    return this.required('JWT_ACCESS_SECRET');
  }

  get jwtAccessTtlSeconds(): number {
    return this.number('JWT_ACCESS_TTL_SECONDS', 900);
  }

  get refreshTtlDays(): number {
    return this.number('REFRESH_TTL_DAYS', 30);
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
    return this.devDefaultFlag('CORS_ALLOW_LOCALHOST');
  }

  /**
   * Shared with the media relay: the API signs in to the relay's control
   * API with it, to tell the relay which cameras to pull.
   */
  get mediaSecret(): string {
    return this.required('MEDIA_SECRET');
  }

  /**
   * The media relay's control API (MediaMTX, e.g. http://media:9997);
   * unset, the relay is not told about cameras (tests, or no relay).
   */
  get mediaApiUrl(): string | undefined {
    return this.config.get<string>('MEDIA_API_URL') || undefined;
  }

  /** How long a ticket to watch a camera lasts, in seconds. */
  get streamTicketTtlSeconds(): number {
    return this.number('STREAM_TICKET_TTL_SECONDS', 4 * 60 * 60);
  }

  /**
   * Redis, for sharing Socket.IO events between copies of the API
   * (e.g. redis://redis:6379). Unset: one copy, events stay in memory.
   */
  get redisUrl(): string | undefined {
    return this.config.get<string>('REDIS_URL') || undefined;
  }

  /**
   * Express's `trust proxy` for running behind the gateway: a number of
   * proxy hops ("1") or a list of addresses. Unset: requests are taken as
   * coming straight from the caller.
   */
  get trustProxy(): number | string | undefined {
    const value = this.config.get<string>('TRUST_PROXY');
    if (!value) return undefined;
    return /^\d+$/.test(value) ? Number(value) : value;
  }

  /**
   * Requests each member may make per minute (sign-in and refresh have
   * their own, lower limits). Counted per user, not per address.
   */
  get rateLimitPerMinute(): number {
    return this.number('RATE_LIMIT_PER_MINUTE', 300);
  }

  /** Whether the API's contract is served at /docs. Off in production. */
  get apiDocs(): boolean {
    return this.devDefaultFlag('API_DOCS');
  }

  get clubTimezone(): string {
    return this.config.get<string>('CLUB_TIMEZONE') ?? 'UTC';
  }

  get ingestMinConfidence(): number {
    return this.number('INGEST_MIN_CONFIDENCE', 0.5);
  }

  /** Where the YOLO pipeline keeps its recordings of visits (shared with it). */
  get recordingsDir(): string {
    return this.config.get<string>('RECORDINGS_DIR') || '/recordings';
  }

  /**
   * How long a horse may lie down before its owner's dashboard and the
   * admin website raise an alert, in minutes.
   */
  get longLieMinutes(): number {
    return this.number('LONG_LIE_MINUTES', DEFAULT_LONG_LIE_MINUTES);
  }

  /**
   * The club's email address (e.g. HCS@horsecaresolutions.com): replies to
   * whoever contacted the club are sent from it, and their emails to it
   * reach the admin Inbox. Unset, nothing is emailed: messages still reach
   * the Inbox, and what would have been sent is logged (development).
   */
  get mailFrom(): string | undefined {
    return this.config.get<string>('MAIL_FROM') || undefined;
  }

  /** The name shown beside [mailFrom] in people's mailboxes. */
  get mailFromName(): string {
    return this.config.get<string>('MAIL_FROM_NAME') || 'HCS';
  }

  /** Whether email is actually sent through SES. */
  get mailEnabled(): boolean {
    return !!this.mailFrom;
  }

  /** The SES region, which must receive email too (e.g. eu-west-1). */
  get awsRegion(): string | undefined {
    return this.config.get<string>('AWS_REGION') || undefined;
  }

  /** The SES configuration set whose delivery events reach /mail/events. */
  get sesConfigurationSet(): string | undefined {
    return this.config.get<string>('SES_CONFIGURATION_SET') || undefined;
  }

  /**
   * Where SES leaves each email it receives, until the API has read it.
   * Unset (with the topic below), incoming email is not accepted.
   */
  get mailInboundBucket(): string | undefined {
    return this.config.get<string>('MAIL_INBOUND_BUCKET') || undefined;
  }

  /** The SNS topic that announces each received email; others are refused. */
  get mailInboundTopicArn(): string | undefined {
    return this.config.get<string>('MAIL_INBOUND_TOPIC_ARN') || undefined;
  }

  /** The SNS topic SES reports deliveries, bounces and complaints on. */
  get mailEventsTopicArn(): string | undefined {
    return this.config.get<string>('MAIL_EVENTS_TOPIC_ARN') || undefined;
  }

  private mailProblems(): string[] {
    const problems: string[] = [];
    const from = this.mailFrom;
    if (from && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(from)) {
      problems.push('MAIL_FROM must be an email address, e.g. HCS@horsecaresolutions.com');
    }
    if ((from || this.mailInboundTopicArn) && !this.awsRegion) {
      problems.push('AWS_REGION is required when MAIL_FROM or MAIL_INBOUND_TOPIC_ARN is set');
    }
    if (this.mailInboundTopicArn && !this.mailInboundBucket) {
      problems.push('MAIL_INBOUND_BUCKET is required when MAIL_INBOUND_TOPIC_ARN is set');
    }
    return problems;
  }

  /** [key] as a number; [fallback] when unset (checked in onModuleInit). */
  private number(key: string, fallback: number): number {
    return Number(this.config.get(key) ?? fallback);
  }

  /** "true" or "false" when [key] is set; else on outside production. */
  private devDefaultFlag(key: string): boolean {
    const value = this.config.get<string>(key);
    if (value !== undefined) return value === 'true';
    return process.env.NODE_ENV !== 'production';
  }

  private required(key: string): string {
    const value = this.config.get<string>(key);
    if (!value) throw new Error(`Missing required environment variable ${key}`);
    return value;
  }
}
