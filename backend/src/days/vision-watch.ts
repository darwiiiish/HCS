import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { SchedulerRegistry } from '@nestjs/schedule';
import { EventKind } from '@prisma/client';
import { PIPELINE_QUIET_MS } from '../cameras/camera.dto';
import { AppConfig } from '../core/app-config';
import { JobLock } from '../core/job-lock';
import { PrismaService } from '../core/prisma.service';
import { RealtimeService } from '../realtime/realtime.service';

const EVERY_MS = 60_000;
/**
 * How far back each look reaches: more than one tick, so a late tick
 * misses nothing. A horse seen twice just gets its day refetched twice.
 */
const LOOK_BACK_MS = 2 * EVERY_MS;

/**
 * Some of a horse's day changes with nothing new arriving: a lie-down
 * grows long enough to alert its owner, and a stalled pipeline falls quiet.
 * Once a minute this finds the horses that just crossed either line and
 * tells their owners' apps (and admins) to refetch the day.
 */
@Injectable()
export class VisionWatch implements OnApplicationBootstrap {
  private readonly logger = new Logger(VisionWatch.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfig,
    private readonly realtime: RealtimeService,
    private readonly scheduler: SchedulerRegistry,
    private readonly lock: JobLock,
  ) {}

  onApplicationBootstrap(): void {
    const timer = setInterval(() => this.tick(), EVERY_MS);
    timer.unref();
    this.scheduler.addInterval('vision-watch', timer);
  }

  async tick(now = new Date()): Promise<void> {
    try {
      await this.lock.run('vision-watch', () => this.look(now), { holdMs: 5_000 });
    } catch (error) {
      this.logger.error('Vision watch failed', error as Error);
    }
  }

  /** The horses whose day just changed by itself, as of [now]. */
  async look(now: Date): Promise<void> {
    const before = (ms: number) => new Date(now.getTime() - ms);
    const longLieMs = this.config.longLieMinutes * 60_000;

    const lieDowns = await this.prisma.horseEvent.findMany({
      where: {
        kind: EventKind.posture,
        endedAt: null,
        startedAt: { gt: before(longLieMs + LOOK_BACK_MS), lte: before(longLieMs) },
        data: { path: ['posture'], equals: 'lying_down' },
      },
      select: { horseId: true },
    });
    const quiet = await this.prisma.camera.findMany({
      where: {
        keyHash: { not: null },
        lastSeenAt: {
          gt: before(PIPELINE_QUIET_MS + LOOK_BACK_MS),
          lte: before(PIPELINE_QUIET_MS),
        },
      },
      select: { stallId: true },
    });
    if (!lieDowns.length && !quiet.length) return;

    const horses = await this.prisma.horse.findMany({
      where: {
        OR: [
          { id: { in: lieDowns.map((e) => e.horseId) } },
          { stallId: { in: quiet.map((c) => c.stallId) } },
        ],
      },
      select: { id: true, ownerId: true },
    });
    for (const horse of horses) this.realtime.horseDayUpdated(horse.id, horse.ownerId);
    if (quiet.length) this.realtime.adminChanged('cameras');
  }
}
