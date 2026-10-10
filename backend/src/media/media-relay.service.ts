import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { JobLock } from '../core/job-lock';
import { PrismaService } from '../core/prisma.service';
import { cameraPath } from './relay';
import { RelayClient } from './relay-client';

/** How often the relay's cameras are checked against the database. */
const RECONCILE_EVERY_MS = 30_000;
/** At startup, how often to try until the relay answers, and for how long. */
const STARTUP_RETRY_MS = 2_000;
const STARTUP_TRIES = 30;

/**
 * Keeps the media relay's list of cameras the same as the database's: every
 * camera with an RTSP address is a path the relay pulls itself (natively,
 * without transcoding), named cam-<id>.
 *
 * Each change is pushed as it is made ([sync]), and the whole list is
 * compared every [RECONCILE_EVERY_MS] ([reconcile]), so a relay that
 * restarted, or a push that failed, is put right within half a minute.
 * With several copies of the API, one copy at a time does the comparing.
 * The calls themselves go through [RelayClient].
 */
@Injectable()
export class MediaRelayService implements OnApplicationBootstrap {
  private readonly logger = new Logger(MediaRelayService.name);
  private reconciling = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly relay: RelayClient,
    private readonly lock: JobLock,
  ) {}

  /**
   * The relay starts after the API (it asks the API about viewers), so the
   * first sync is retried every couple of seconds until the relay answers,
   * instead of leaving cameras unwatchable until the next 30-second check.
   */
  onApplicationBootstrap(): void {
    if (this.relay.enabled) void this.syncAtStartup();
  }

  private async syncAtStartup(): Promise<void> {
    for (let attempt = 1; attempt <= STARTUP_TRIES; attempt++) {
      if (await this.reconcile(attempt < STARTUP_TRIES)) return;
      await new Promise((resolve) => setTimeout(resolve, STARTUP_RETRY_MS));
    }
  }

  /** Brings the relay's copy of one camera up to date. Never throws. */
  async sync(cameraId: string): Promise<void> {
    if (!this.relay.enabled) return;
    try {
      const camera = await this.prisma.camera.findUnique({ where: { id: cameraId } });
      if (camera?.streamUrl) {
        await this.relay.put(cameraPath(cameraId), camera.streamUrl);
      } else {
        await this.relay.remove(cameraPath(cameraId));
      }
    } catch (error) {
      this.logger.warn(`relay sync of camera ${cameraId} failed: ${(error as Error).message}`);
    }
  }

  /**
   * Compares the relay with the database (or leaves it to the copy already
   * doing so). False if the relay could not be reached; [quiet] skips the
   * warning, for the startup retries.
   */
  @Interval(RECONCILE_EVERY_MS)
  async reconcile(quiet = false): Promise<boolean> {
    if (!this.relay.enabled || this.reconciling) return true;
    this.reconciling = true;
    try {
      await this.lock.run('relay-reconcile', () => this.compare());
      return true;
    } catch (error) {
      if (!quiet) this.logger.warn(`relay reconcile failed: ${(error as Error).message}`);
      return false;
    } finally {
      this.reconciling = false;
    }
  }

  /** Adds, replaces and removes relay paths until they match the database. */
  private async compare(): Promise<void> {
    const [cameras, onRelay] = await Promise.all([
      this.prisma.camera.findMany({
        where: { streamUrl: { not: null } },
        select: { id: true, streamUrl: true },
      }),
      this.relay.cameraPaths(),
    ]);
    const wanted = new Map(cameras.map((c) => [cameraPath(c.id), c.streamUrl!]));
    for (const [name, source] of wanted) {
      if (onRelay.get(name) !== source) await this.relay.put(name, source);
    }
    for (const name of onRelay.keys()) {
      if (!wanted.has(name)) await this.relay.remove(name);
    }
  }
}
