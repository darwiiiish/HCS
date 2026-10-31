import { Injectable } from '@nestjs/common';
import { EventKind, EventSource, Horse, HorseEvent } from '@prisma/client';
import { PIPELINE_QUIET_MS, VisionStatus } from '../cameras/camera.dto';
import { AppConfig } from '../core/app-config';
import { ClubClock, ClubDay } from '../core/club-clock';
import { PrismaService } from '../core/prisma.service';
import { notesOf } from '../vitals/goal-notes';
import { VitalsService } from '../vitals/vitals.service';
import { DaySummary, DayTargets, DayVision, summariseDay, targetsOf } from './day-summary';

@Injectable()
export class DaysService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: ClubClock,
    private readonly config: AppConfig,
    private readonly vitals: VitalsService,
  ) {}

  /** What [horse]'s day is measured against: its own goals, or the stable's. */
  async targetsFor(horse: Horse): Promise<DayTargets> {
    return targetsOf(horse, await this.vitals.goals());
  }

  /**
   * The horse's day [date] (club calendar), or today. Today, a spell out of
   * the stall still going on counts too: the pipeline posts one only once
   * the horse is back.
   */
  async summary(horse: Horse, date?: string): Promise<DaySummary> {
    const day = this.clock.day(date);
    const now = new Date();
    const running = now >= day.start && now < day.end;
    const [events, vision, targets] = await Promise.all([
      this.eventsOn(horse.id, day),
      running ? this.visionOf(horse, now) : null,
      this.targetsFor(horse),
    ]);
    if (vision?.outSince) {
      events.push({
        id: 'out-now',
        horseId: horse.id,
        stallId: horse.stallId,
        kind: EventKind.away,
        startedAt: new Date(vision.outSince),
        endedAt: null,
        data: {},
        confidence: null,
        source: EventSource.vision,
        externalId: null,
        createdAt: now,
      });
    }
    const summary = summariseDay(events, targets, day, now, this.config.longLieMinutes);
    summary.day.vision = vision;
    summary.day.goalNotes = notesOf(horse.goalNotes);
    return summary;
  }

  /**
   * The horse's events on [day], plus the posture it was already in when
   * the day began, so a horse lying down since before midnight still reads
   * as lying down, and any spell out of the stall that ran on into the day.
   */
  async eventsOn(horseId: string, day: ClubDay): Promise<HorseEvent[]> {
    const [events, carried] = await Promise.all([
      this.prisma.horseEvent.findMany({
        where: {
          horseId,
          OR: [
            { startedAt: { gte: day.start, lt: day.end } },
            {
              kind: { in: [EventKind.away, EventKind.activity] },
              startedAt: { lt: day.start },
              endedAt: { gt: day.start },
            },
          ],
        },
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
    const inStall = watching && says.length ? says.some(Boolean) : null;
    // Out since the last of them lost sight of it; unknown if any cannot say.
    const since = statuses.filter((s) => s.horse === false).map((s) => s.outSince);
    const outSince =
      inStall === false && since.length && since.every((s) => !!s)
        ? new Date(Math.max(...since.map((s) => Date.parse(s!)))).toISOString()
        : null;
    return {
      watching,
      lastSeenAt: last ? new Date(last).toISOString() : null,
      inStall,
      person: watching && statuses.some((s) => s.person),
      doing: watching ? (statuses.find((s) => s.doing)?.doing ?? null) : null,
      outSince,
    };
  }
}
