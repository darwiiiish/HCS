import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { SchedulerRegistry } from '@nestjs/schedule';
import { Horse, Vital } from '@prisma/client';
import { ClubClock } from '../core/club-clock';
import { JobLock } from '../core/job-lock';
import { PrismaService } from '../core/prisma.service';
import { isUniqueViolation } from '../core/prisma-errors';
import { VITAL_FULL, vitalsOf } from '../days/day-summary';
import { DaysService } from '../days/days.service';
import { dateColumn } from '../reports/report.dto';
import { variantOf, vitalFullText } from './push-text';
import { PushService } from './push.service';

/**
 * A minute or two: a spell out of the stall fills activity as it goes on,
 * with nothing arriving to say so.
 */
const EVERY_MS = 2 * 60_000;

/**
 * Tells a horse's owner when one of its four vitals reaches 100% today,
 * once per vital per day: on the detection that fills it, and on a sweep
 * every couple of minutes for what fills by itself (time out of the stall).
 * Only horses whose owner has a phone to tell are looked at.
 */
@Injectable()
export class VitalAlerts implements OnApplicationBootstrap {
  private readonly logger = new Logger(VitalAlerts.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly days: DaysService,
    private readonly clock: ClubClock,
    private readonly push: PushService,
    private readonly scheduler: SchedulerRegistry,
    private readonly lock: JobLock,
  ) {}

  onApplicationBootstrap(): void {
    const timer = setInterval(() => this.tick(), EVERY_MS);
    timer.unref();
    this.scheduler.addInterval('vital-alerts', timer);
  }

  async tick(): Promise<void> {
    try {
      await this.lock.run('vital-alerts', () => this.sweep(), { holdMs: 5_000 });
    } catch (error) {
      this.logger.error('Vital sweep failed', error as Error);
    }
  }

  /** Every owned horse whose vitals are not all told today. */
  async sweep(): Promise<void> {
    const today = dateColumn(this.clock.day().date);
    const horses = await this.prisma.horse.findMany({
      where: { owner: { isActive: true, pushDevices: { some: {} } } },
      include: { vitalAlerts: { where: { date: today }, select: { vital: true } } },
    });
    const all = Object.values(Vital).length;
    for (const { vitalAlerts, ...horse } of horses) {
      if (vitalAlerts.length < all) await this.check(horse);
    }
  }

  /**
   * Tells [horse]'s owner of each vital it has filled today that they have
   * not been told of yet. Never throws.
   */
  async check(horse: Horse): Promise<void> {
    if (!horse.ownerId) return;
    try {
      if (!(await this.push.reachable(horse.ownerId))) return;
      const { day } = await this.days.summary(horse);
      const date = dateColumn(day.date);
      const vitals = vitalsOf(day);
      for (const vital of Object.values(Vital)) {
        const share = vitals[vital];
        if (share === null || share < VITAL_FULL) continue;
        if (!(await this.claim(horse.id, date, vital))) continue;
        await this.push.toUser(
          horse.ownerId,
          (language) =>
            vitalFullText(vital, horse.name, language, variantOf(horse.id, day.date, vital)),
          { type: 'vital', vital, horseId: horse.id, date: day.date },
          horse.coatPreset,
        );
      }
    } catch (error) {
      this.logger.error(`Vital check of ${horse.id} failed`, error as Error);
    }
  }

  /**
   * Records that [vital] is full on [date]; false when it already was, by
   * this copy of the API or another, so it is told only once.
   */
  private async claim(horseId: string, date: Date, vital: Vital): Promise<boolean> {
    try {
      await this.prisma.vitalAlert.create({ data: { horseId, date, vital } });
      return true;
    } catch (error) {
      if (isUniqueViolation(error)) return false;
      throw error;
    }
  }
}
