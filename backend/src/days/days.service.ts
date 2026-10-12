import { Injectable } from '@nestjs/common';
import { EventKind, Horse, HorseEvent } from '@prisma/client';
import { PIPELINE_QUIET_MS, VisionStatus } from '../cameras/camera.dto';
import { AppConfig } from '../core/app-config';
import { ClubClock, ClubDay } from '../core/club-clock';
import { PrismaService } from '../core/prisma.service';
import { DaySummary, DayVision, summariseDay, targetsOf } from './day-summary';

@Injectable()
export class DaysService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: ClubClock,
    private readonly config: AppConfig,
  ) {}

  /** The horse's day [date] (club calendar), or today. */
  async summary(horse: Horse, date?: string): Promise<DaySummary> {
    const day = this.clock.day(date);
    const now = new Date();
    const events = await this.eventsOn(horse.id, day);
    const summary = summariseDay(events, targetsOf(horse), day, now, this.config.longLieMinutes);
    if (now >= day.start && now < day.end) {
      summary.day.vision = await this.visionOf(horse, now);
    }
    return summary;
  }

  /**
   * The horse's events on [day], plus the posture it was already in when
   * the day began, so a horse lying down since before midnight still reads
   * as lying down.
   */
  async eventsOn(horseId: string, day: ClubDay): Promise<HorseEvent[]> {
    const [events, carried] = await Promise.all([
      this.prisma.horseEvent.findMany({
        where: { horseId, startedAt: { gte: day.start, lt: day.end } },
        orderBy: { startedAt: 'asc' },
      }),
      this.prisma.horseEvent.findFirst({
        where: {
          horseId,
          kind: EventKind.posture,
          startedAt: { lt: day.start },
          OR: [{ endedAt: null }, { endedAt: { gt: day.start } }],
        },
        orderBy: { startedAt: 'desc' },
      }),
    ]);
    return carried ? [carried, ...events] : events;
  }

  /**
   * Whether a YOLO pipeline is watching the horse's stall: null when no
   * camera there has a key, so there is no AI to speak of.
   */
  private async visionOf(horse: Horse, now: Date): Promise<DayVision | null> {
    if (!horse.stallId) return null;
    const cameras = await this.prisma.camera.findMany({
      where: { stallId: horse.stallId, keyHash: { not: null } },
      select: { lastSeenAt: true, visionStatus: true },
    });
    if (!cameras.length) return null;
    const last = Math.max(0, ...cameras.map((c) => c.lastSeenAt?.getTime() ?? 0));
    const watching = now.getTime() - last < PIPELINE_QUIET_MS;
    // Out only when every camera that says so agrees the horse is gone.
    const statuses = cameras
      .map((c) => c.visionStatus as unknown as VisionStatus | null)
      .filter((s): s is VisionStatus => !!s);
    const says = statuses.map((s) => s.horse).filter((horse): horse is boolean => horse !== undefined);
    return {
      watching,
      lastSeenAt: last ? new Date(last).toISOString() : null,
      inStall: watching && says.length ? says.some(Boolean) : null,
      person: watching && statuses.some((s) => s.person),
      doing: watching ? (statuses.find((s) => s.doing)?.doing ?? null) : null,
    };
  }
}
