import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { readFile } from 'node:fs/promises';
import { monitorEventLoopDelay } from 'node:perf_hooks';
import { createClient } from 'redis';
import { PIPELINE_QUIET_MS } from '../cameras/camera.dto';
import { AppConfig } from '../core/app-config';
import { PrismaService } from '../core/prisma.service';
import { RelayClient } from '../media/relay-client';
import { RebootControlService } from './reboot-control.service';

/** Older than this, the host's collector has stopped. */
const STALE_SECONDS = 90;

/**
 * Puts together the Server health tab: the host's vitals from the
 * collector's file (infra/server-health/collect.py, which runs outside
 * Docker and so sees the whole machine), plus what only the API can see:
 * the database and this process.
 */
@Injectable()
export class ServerHealthService implements OnModuleDestroy {
  private readonly logger = new Logger(ServerHealthService.name);
  private readonly loop = monitorEventLoopDelay({ resolution: 20 });
  private redis?: ReturnType<typeof createClient>;

  constructor(
    private readonly config: AppConfig,
    private readonly prisma: PrismaService,
    private readonly relay: RelayClient,
    private readonly control: RebootControlService,
  ) {
    this.loop.enable();
  }

  async onModuleDestroy() {
    await this.redis?.quit().catch(() => undefined);
  }

  async report() {
    const [host, database, redis, relay, cameras, reboot] = await Promise.all([
      this.host(),
      this.database(),
      this.redisCheck(),
      this.relayCheck(),
      this.cameras(),
      this.control.status(),
    ]);
    return {
      generatedAt: new Date().toISOString(),
      host,
      reboot,
      database,
      api: this.api(),
      services: { redis, relay, cameras, integrations: this.integrations() },
    };
  }

  /** Redis answers PING (the Socket.IO bus between copies of the API). */
  private async redisCheck() {
    const url = this.config.redisUrl;
    if (!url) return { configured: false as const };
    const started = performance.now();
    try {
      if (!this.redis) {
        const client = createClient({ url, socket: { connectTimeout: 3_000, reconnectStrategy: false } });
        client.on('error', () => undefined);
        await client.connect();
        this.redis = client;
      }
      await Promise.race([
        this.redis.ping(),
        new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 3_000)),
      ]);
      return { configured: true as const, ok: true, latencyMs: performance.now() - started };
    } catch (error) {
      await this.redis?.disconnect().catch(() => undefined);
      this.redis = undefined;
      return { configured: true as const, ok: false, error: `Redis did not answer (${(error as Error).message}).` };
    }
  }

  /** The media relay's control API answers, and holds a path per camera. */
  private async relayCheck() {
    if (!this.relay.enabled) return { configured: false as const };
    const started = performance.now();
    try {
      const paths = await this.relay.cameraPaths();
      return { configured: true as const, ok: true, latencyMs: performance.now() - started, paths: paths.size };
    } catch (error) {
      return { configured: true as const, ok: false, error: `The relay did not answer (${(error as Error).message}).` };
    }
  }

  /** Each camera, and whether its vision pipeline has been heard from lately. */
  private async cameras() {
    try {
      const rows = await this.prisma.camera.findMany({
        select: {
          name: true,
          streamUrl: true,
          keyHash: true,
          lastSeenAt: true,
          stall: { select: { code: true, label: true } },
        },
        orderBy: { name: 'asc' },
      });
      const quietBefore = Date.now() - PIPELINE_QUIET_MS;
      const list = rows.map((c) => {
        const host = c.streamUrl ? hostOf(c.streamUrl) : null;
        return {
          name: c.name,
          stall: c.stall ? c.stall.label || c.stall.code : null,
          source: host,
          simulated: !!host && host.startsWith('demo-camera'),
          hasStream: !!c.streamUrl,
          hasKey: !!c.keyHash,
          lastSeenAt: c.lastSeenAt?.toISOString() ?? null,
          watched: !!c.lastSeenAt && c.lastSeenAt.getTime() > quietBefore,
        };
      });
      return { ok: true as const, quietAfterSeconds: PIPELINE_QUIET_MS / 1000, list };
    } catch {
      return { ok: false as const, error: 'Could not read the cameras.' };
    }
  }

  /** Outside services the API uses: whether each is set up (never the secrets). */
  private integrations() {
    return {
      claude: {
        configured: !!this.config.anthropicApiKey,
        detail: this.config.anthropicApiKey
          ? `${this.config.vlmModel}${this.config.anthropicBaseUrl ? ` via ${hostOf(this.config.anthropicBaseUrl)}` : ''}`
          : 'ANTHROPIC_API_KEY unset: the VLM check is off',
      },
      firebase: {
        configured: !!this.config.firebaseCredentials,
        detail: this.config.firebaseCredentials
          ? `project ${this.config.firebaseCredentials.projectId}`
          : 'FIREBASE_* unset: notifications are only logged',
      },
      email: {
        configured: this.config.mailEnabled && !!this.config.smtpUser,
        detail: this.config.mailEnabled
          ? `${this.config.smtpHost}:${this.config.smtpPort}, from ${this.config.mailFrom}`
          : 'MAIL_FROM unset: email is only logged',
      },
    };
  }

  private async host() {
    try {
      const data = JSON.parse(await readFile(this.config.serverHealthFile, 'utf8'));
      const age = (Date.now() - Date.parse(data.collectedAt)) / 1000;
      return { available: true as const, ageSeconds: age, stale: age > STALE_SECONDS, ...data };
    } catch (error) {
      const missing = (error as NodeJS.ErrnoException).code === 'ENOENT';
      return {
        available: false as const,
        reason: missing
          ? 'The host collector is not running. Install it with: sudo infra/server-health/install.sh'
          : 'Could not read the host collector\'s file.',
      };
    }
  }

  private async database() {
    const started = performance.now();
    try {
      const [size] = await this.prisma.$queryRaw<{ bytes: bigint }[]>`
        SELECT pg_database_size(current_database()) AS bytes`;
      const latencyMs = performance.now() - started;
      const [conn] = await this.prisma.$queryRaw<
        { total: bigint; active: bigint; idle_in_tx: bigint; max: number; longest: number | null }[]
      >`
        SELECT count(*) AS total,
               count(*) FILTER (WHERE state = 'active') AS active,
               count(*) FILTER (WHERE state LIKE 'idle in transaction%') AS idle_in_tx,
               current_setting('max_connections')::int AS max,
               EXTRACT(EPOCH FROM max(now() - query_start)
                 FILTER (WHERE state = 'active' AND pid <> pg_backend_pid()))::float AS longest
        FROM pg_stat_activity WHERE datname = current_database()`;
      const [stats] = await this.prisma.$queryRaw<
        { hits: bigint; reads: bigint; deadlocks: bigint; started: Date; version: string }[]
      >`
        SELECT blks_hit AS hits, blks_read AS reads, deadlocks,
               pg_postmaster_start_time() AS started, version() AS version
        FROM pg_stat_database WHERE datname = current_database()`;
      const tables = await this.prisma.$queryRaw<{ name: string; rows: bigint; bytes: bigint }[]>`
        SELECT relname AS name, n_live_tup AS rows, pg_total_relation_size(relid) AS bytes
        FROM pg_stat_user_tables ORDER BY pg_total_relation_size(relid) DESC LIMIT 8`;
      const lookups = Number(stats.hits) + Number(stats.reads);
      return {
        ok: true as const,
        latencyMs,
        sizeBytes: Number(size.bytes),
        connections: {
          total: Number(conn.total),
          active: Number(conn.active),
          idleInTransaction: Number(conn.idle_in_tx),
          max: conn.max,
        },
        longestQuerySeconds: conn.longest,
        cacheHitFraction: lookups ? Number(stats.hits) / lookups : null,
        deadlocks: Number(stats.deadlocks),
        startedAt: stats.started.toISOString(),
        version: stats.version.split(' on ')[0],
        largestTables: tables.map((t) => ({ name: t.name, rows: Number(t.rows), bytes: Number(t.bytes) })),
      };
    } catch (error) {
      this.logger.warn(`Database health check failed: ${error}`);
      return { ok: false as const, error: 'The database did not answer.' };
    }
  }

  private api() {
    const memory = process.memoryUsage();
    const report = {
      uptimeSeconds: process.uptime(),
      node: process.version,
      rssBytes: memory.rss,
      heapUsedBytes: memory.heapUsed,
      heapTotalBytes: memory.heapTotal,
      eventLoopDelayMs: {
        mean: this.loop.mean / 1e6,
        p99: this.loop.percentile(99) / 1e6,
        max: this.loop.max / 1e6,
      },
    };
    this.loop.reset();
    return report;
  }
}

/** The host[:port] of a URL, without any credentials in it. */
function hostOf(url: string): string | null {
  try {
    return new URL(url).host;
  } catch {
    return null;
  }
}
