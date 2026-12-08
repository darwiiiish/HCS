import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { SchedulerRegistry } from '@nestjs/schedule';
import { Horse } from '@prisma/client';
import { DateTime } from 'luxon';
import { AppConfig } from '../core/app-config';
import { ClubClock } from '../core/club-clock';
import { JobLock } from '../core/job-lock';
import { PrismaService } from '../core/prisma.service';
import { chainPostures } from '../events/posture-chain';
import { RealtimeService } from '../realtime/realtime.service';
import { dateColumn } from '../reports/report.dto';
import { ReportsService } from '../reports/reports.service';
import { demoDay, happenedBy } from './demo-day';

const EVERY_MS = 5 * 60_000;
/** How many finished days a demo horse always has filed. */
export const DEMO_DAYS_BACK = 14;

/**
 * Keeps the demo members' horses (DEMO_MEMBER_EMAILS) living a day the way a
 * watched horse does, with no camera: every few minutes it writes what the
 * horse "did" since the last look (demoDay), and files any finished day of
 * the last two weeks still missing its report. So whoever signs in as a demo
 * member, whenever they do, finds today going on and the past days filed.
 * Members not named are never touched. With several copies of the API, only
 * one writes (JobLock).
 */
@Injectable()
export class DemoFeed implements OnApplicationBootstrap {
  private readonly logger = new Logger(DemoFeed.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfig,
    private readonly clock: ClubClock,
    private readonly reports: ReportsService,
    private readonly realtime: RealtimeService,
    private readonly scheduler: SchedulerRegistry,
    private readonly lock: JobLock,
  ) {}

  onApplicationBootstrap(): void {
    if (!this.config.demoMemberEmails.length) return;
    const timer = setInterval(() => this.tick(), EVERY_MS);
    timer.unref();
    this.scheduler.addInterval('demo-feed', timer);
    // At once too, so a demo member is ready as soon as the server is.
    void this.tick();
  }

  async tick(now = new Date()): Promise<void> {
    try {
      await this.lock.run('demo-feed', () => this.feed(now), { holdMs: 30_000, timeoutMs: 5 * 60_000 });
    } catch (error) {
      this.logger.error('Demo feed failed', error as Error);
    }
  }

  /** Brings every demo horse up to [now]. */
  async feed(now: Date): Promise<void> {
    const emails = this.config.demoMemberEmails;
    if (!emails.length) return;
    const horses = await this.prisma.horse.findMany({
      where: { owner: { email: { in: emails, mode: 'insensitive' } } },
    });
    for (const horse of horses) {
      try {
        await this.feedHorse(horse, now);
      } catch (error) {
        this.logger.error(`Demo feed for ${horse.id} failed`, error as Error);
      }
    }
  }

  private async feedHorse(horse: Horse, now: Date): Promise<void> {
    const today = DateTime.fromJSDate(now).setZone(this.clock.zone).toISODate()!;
    const dates = Array.from({ length: DEMO_DAYS_BACK + 1 }, (_, i) =>
      DateTime.fromISO(today).minus({ days: DEMO_DAYS_BACK - i }).toISODate()!,
    );

    // Oldest first: each day's postures close the day before's last one,
    // and each report's "normal" reads the days filed before it.
    let wroteToday = false;
    for (const date of dates) {
      const day = this.clock.day(date);
      const due = happenedBy(demoDay(horse.id, horse.stallId, day, this.clock.zone), now);
      const written = await this.prisma.horseEvent.findMany({
        where: { horseId: horse.id, externalId: { in: due.map((row) => row.externalId!) } },
        select: { externalId: true },
      });
      const seen = new Set(written.map((e) => e.externalId));
      const rows = due.filter((row) => !seen.has(row.externalId!));
      if (rows.length) {
        await this.prisma.$transaction(async (tx) => {
          await chainPostures(tx, rows);
          await tx.horseEvent.createMany({ data: rows, skipDuplicates: true });
        });
        if (date === today) wroteToday = true;
      }
      if (date === today) continue;
      const filed = await this.prisma.dailyReport.findUnique({
        where: { horseId_date: { horseId: horse.id, date: dateColumn(date) } },
        select: { id: true },
      });
      if (rows.length || !filed) await this.reports.build(horse, date);
    }
    if (wroteToday) this.realtime.horseDayUpdated(horse.id, horse.ownerId);
  }
}
