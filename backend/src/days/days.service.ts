import { Injectable } from '@nestjs/common';
import { EventKind, Horse, HorseEvent } from '@prisma/client';
import { ClubClock, ClubDay } from '../common/club-clock';
import { targetsOf } from '../horses/horse.dto';
import { PrismaService } from '../prisma/prisma.service';
import { DaySummary, summariseDay } from './day-summary';

@Injectable()
export class DaysService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: ClubClock,
  ) {}

  /** The horse's day [date] (club calendar), or today. */
  async summary(horse: Horse, date?: string): Promise<DaySummary> {
    const day = this.clock.day(date);
    const events = await this.eventsOn(horse.id, day);
    return summariseDay(events, targetsOf(horse), day);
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
}
