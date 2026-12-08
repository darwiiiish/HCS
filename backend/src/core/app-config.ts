import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { IANAZone } from 'luxon';
import { DEFAULT_LONG_LIE_MINUTES } from '../days/day-summary';

/** What .env.example and the docs put where a secret goes. */
const PLACEHOLDER_SECRETS = new Set(['change-me', 'changeme', 'secret', 'password']);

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
    } else {
      problems.push(...this.secretProblems());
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
    for (const [key, value] of Object.entries(this.minAppBuild)) {
      if (!(Number.isInteger(value) && value >= 0)) {
        problems.push(`MIN_APP_BUILD_${key.toUpperCase()} must be a whole number, 0 or more`);
      }
    }
    for (const [key, value] of positive) {
      if (!(value > 0)) problems.push(`${key} must be a positive number`);
    }
    if (!(this.ingestMinConfidence >= 0 && this.ingestMinConfidence <= 1)) {
      problems.push('INGEST_MIN_CONFIDENCE must be between 0 and 1');
    }
    problems.push(...this.mailProblems());
    problems.push(...this.firebaseProblems());
    if (!IANAZone.isValidZone(this.clubTimezone)) {
      problems.push(`CLUB_TIMEZONE "${this.clubTimezone}" is not an IANA timezone`);
    }
    if (problems.length) {
      throw new Error(`Invalid environment:\n  - ${problems.join('\n  - ')}`);
    }
  }

  /**
   * JWT_ACCESS_SECRET signs every sign-in token (and, from it, camera tickets
   * and recording links), so whoever knows it can sign in as anyone, an admin
   * included. The placeholder in .env.example is public: a server that still
   * has it does not start in production. A short one only draws a warning,
   * since stopping a server that is running on a real secret would be worse.
   */
  private secretProblems(): string[] {
    const secret = this.config.get<string>('JWT_ACCESS_SECRET') ?? '';
    if (process.env.NODE_ENV !== 'production') return [];
    if (PLACEHOLDER_SECRETS.has(secret.trim().toLowerCase())) {
      return ['JWT_ACCESS_SECRET is still the placeholder from .env.example: anyone could sign in as an admin'];
    }
    if (secret.length < 32) {
      new Logger(AppConfig.name).warn(
        'JWT_ACCESS_SECRET is shorter than 32 characters: replace it with a long random one (signs everyone out)',
      );
    }
    return [];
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
   * The demo members (store reviewers' sign-in): their horses live a made-up
   * day, written as it goes (DemoFeed), so their dashboard and reports are
   * never empty. Comma-separated emails; unset, there are none.
   */
  get demoMemberEmails(): string[] {
    return (this.config.get<string>('DEMO_MEMBER_EMAILS') ?? '')
      .split(',')
      .map((email) => email.trim().toLowerCase())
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
   * Shared with the vision pipeline: with it, the pipeline reads which
   * cameras have a YOLO key, and their keys (GET /vision/cameras), so a
   * camera given a key in the admin website is watched at once. Unset, the
   * pipeline only watches the cameras in its own VISION_CAMERAS.
   */
  get visionToken(): string | undefined {
    return this.config.get<string>('VISION_TOKEN') || undefined;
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

  /** Where the photos and videos members send support are kept. */
  get supportFilesDir(): string {
    return this.config.get<string>('SUPPORT_FILES_DIR') || '/support-files';
  }

  /**
   * The Claude API key for the VLM check (admin website: a camera's frame
   * read by a vision-language model). Unset: the check is off.
   */
  get anthropicApiKey(): string | undefined {
    return this.config.get<string>('ANTHROPIC_API_KEY') || undefined;
  }

  /**
   * Another endpoint speaking the Claude Messages API for the VLM check,
   * e.g. OpenRouter (https://openrouter.ai/api); the key then goes as a
   * bearer token. Unset: Anthropic's own API.
   */
  get anthropicBaseUrl(): string | undefined {
    return this.config.get<string>('ANTHROPIC_BASE_URL') || undefined;
  }

  /** The Claude model the VLM check asks (OpenRouter: anthropic/claude-haiku-5.5). */
  get vlmModel(): string {
    return this.config.get<string>('VLM_MODEL') || 'claude-haiku-5-5';
  }

  /**
   * How long a horse may lie down before its owner's dashboard and the
   * admin website raise an alert, in minutes.
   */
  get longLieMinutes(): number {
    return this.number('LONG_LIE_MINUTES', DEFAULT_LONG_LIE_MINUTES);
  }

  /**
   * The club's email address (e.g. HCS@horsecaresolutions.com): answers to
   * whoever contacted the club are sent from it. Unset, nothing is emailed:
   * messages still reach the Inbox, and what would have been sent is logged
   * (development).
   */
  get mailFrom(): string | undefined {
    return this.config.get<string>('MAIL_FROM') || undefined;
  }

  /** The name shown beside [mailFrom] in people's mailboxes. */
  get mailFromName(): string {
    return this.config.get<string>('MAIL_FROM_NAME') || 'HCS';
  }

  /**
   * Where people's replies go: an address at the domain Brevo receives for
   * the club (e.g. HCS@reply.horsecaresolutions.com), whose email reaches the
   * Inbox through /mail/inbound. Unset, replies go to [mailFrom].
   */
  get mailReplyTo(): string | undefined {
    return this.config.get<string>('MAIL_REPLY_TO') || undefined;
  }

  /** Whether email is actually sent. */
  get mailEnabled(): boolean {
    return !!this.mailFrom;
  }

  /** The SMTP relay email is sent through: Brevo's unless set. */
  get smtpHost(): string {
    return this.config.get<string>('SMTP_HOST') || 'smtp-relay.brevo.com';
  }

  get smtpPort(): number {
    return this.number('SMTP_PORT', 587);
  }

  /** The relay's login (Brevo: SMTP & API → SMTP). */
  get smtpUser(): string | undefined {
    return this.config.get<string>('SMTP_USER') || undefined;
  }

  get smtpPassword(): string | undefined {
    return this.config.get<string>('SMTP_PASSWORD') || undefined;
  }

  /**
   * The secret Brevo's webhooks send in the X-HCS-Webhook-Token header, so
   * nobody else can post to /mail/*. Unset, those routes do not exist.
   */
  get mailWebhookToken(): string | undefined {
    return this.config.get<string>('MAIL_WEBHOOK_TOKEN') || undefined;
  }

  /**
   * The Firebase service account notifications are sent with (Firebase
   * console → Project settings → Service accounts → Generate new private
   * key): the project_id, client_email and private_key of the file it
   * downloads. Unset, notifications are only logged.
   */
  get firebaseCredentials():
    | { projectId: string; clientEmail: string; privateKey: string }
    | undefined {
    const projectId = this.config.get<string>('FIREBASE_PROJECT_ID');
    const clientEmail = this.config.get<string>('FIREBASE_CLIENT_EMAIL');
    const privateKey = this.config.get<string>('FIREBASE_PRIVATE_KEY');
    if (!projectId || !clientEmail || !privateKey) return undefined;
    // A .env keeps the key on one line, its line breaks written as \n.
    return { projectId, clientEmail, privateKey: privateKey.replace(/\\n/g, '\n') };
  }

  /**
   * Where phones reach the API from outside (e.g.
   * https://api.horsecaresolutions.com), for links they open without the
   * app: the horse's face beside a notification. Unset, there are none.
   */
  get publicApiUrl(): string | undefined {
    return this.config.get<string>('PUBLIC_API_URL')?.replace(/\/+$/, '') || undefined;
  }

  /**
   * The oldest build of the app (the +N of its version) each platform may
   * still run; an older one shows only a page asking the member to update.
   * 0, the default, lets every build in.
   */
  get minAppBuild(): { ios: number; android: number } {
    return {
      ios: this.number('MIN_APP_BUILD_IOS', 0),
      android: this.number('MIN_APP_BUILD_ANDROID', 0),
    };
  }

  /**
   * Where that page's Update button takes each platform: the app's page in
   * the App Store (App Store Connect → App Information → Apple ID gives its
   * id) and on Google Play.
   */
  get appStoreUrls(): { ios: string; android: string } {
    return {
      ios: this.config.get<string>('APP_STORE_URL') || 'https://apps.apple.com/',
      android:
        this.config.get<string>('PLAY_STORE_URL') ||
        'https://play.google.com/store/apps/details?id=com.hcs.hcs_app',
    };
  }

  private firebaseProblems(): string[] {
    const keys = ['FIREBASE_PROJECT_ID', 'FIREBASE_CLIENT_EMAIL', 'FIREBASE_PRIVATE_KEY'];
    const set = keys.filter((key) => !!this.config.get<string>(key));
    if (!set.length) return [];
    if (set.length < keys.length) {
      return [`${keys.join(', ')} are set together (missing ${keys.filter((k) => !set.includes(k)).join(', ')})`];
    }
    return this.firebaseCredentials!.privateKey.includes('PRIVATE KEY')
      ? []
      : ['FIREBASE_PRIVATE_KEY must be the private_key of the service account file'];
  }

  private mailProblems(): string[] {
    const problems: string[] = [];
    const isEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
    const from = this.mailFrom;
    if (from && !isEmail(from)) {
      problems.push('MAIL_FROM must be an email address, e.g. HCS@horsecaresolutions.com');
    }
    if (this.mailReplyTo && !isEmail(this.mailReplyTo)) {
      problems.push('MAIL_REPLY_TO must be an email address, e.g. HCS@reply.horsecaresolutions.com');
    }
    if (from && (!this.smtpUser || !this.smtpPassword)) {
      problems.push('SMTP_USER and SMTP_PASSWORD are required when MAIL_FROM is set');
    }
    if (!(this.smtpPort > 0)) problems.push('SMTP_PORT must be a positive number');
    const token = this.mailWebhookToken;
    if (token && token.length < 24) {
      problems.push('MAIL_WEBHOOK_TOKEN must be at least 24 characters');
    }
    const vision = this.visionToken;
    if (vision && vision.length < 24) {
      problems.push('VISION_TOKEN must be at least 24 characters');
    }
    return problems;
  }

  /** [key] as a number; [fallback] when unset (checked in onModuleInit). */
  private number(key: string, fallback: number): number {
    // Compose passes an unset "${KEY:-}" through as "": that is unset too.
    const value = this.config.get<string | number>(key);
    return Number(value === undefined || value === '' ? fallback : value);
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
