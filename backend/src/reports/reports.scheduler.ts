import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { SchedulerRegistry } from '@nestjs/schedule';
import { CronJob } from 'cron';
import { AppConfig } from '../core/app-config';
import { ClubClock } from '../core/club-clock';
import { JobLock } from '../core/job-lock';
import { ReportAlerts } from '../push/report-alerts';
import { ReportsService } from './reports.service';

/**
 * At 00:00:30 club time (cron's first field is the second): the owner's phone
 * says 12:00 AM, as they expect, and the half minute lets the last detections
 * of the day, which the vision pipeline confirms over a few seconds, arrive.
 * A detection that is later still rebuilds its day's report
 * (ReportsService.rebuildIfPast), and an owner is told once however often it
 * is rebuilt, so nothing depends on waiting longer than this.
 */
export const NIGHTLY_AT = '30 0 0 * * *';

/**
 * Files yesterday's reports just after the club's midnight, and tells each
 * owner theirs is ready.
 *
 * Registered at startup rather than with @Cron, so the timezone comes from
 * AppConfig (CLUB_TIMEZONE) once .env is loaded, not from whatever
 * process.env held when this file was first imported. With several copies
 * of the API, only one files the reports (JobLock).
 */
@Injectable()
export class ReportsScheduler implements OnApplicationBootstrap {
  private readonly logger = new Logger(ReportsScheduler.name);

  constructor(
    private readonly reports: ReportsService,
    private readonly scheduler: SchedulerRegistry,
    private readonly config: AppConfig,
    private readonly lock: JobLock,
    private readonly alerts: ReportAlerts,
    private readonly clock: ClubClock,
  ) {}

  onApplicationBootstrap(): void {
    const job = CronJob.from({
      cronTime: NIGHTLY_AT,
      timeZone: this.config.clubTimezone,
      onTick: () => this.nightly(),
    });
    this.scheduler.addCronJob('nightly-reports', job);
    job.start();
  }

  async nightly(): Promise<void> {
    try {
      await this.lock.run(
        'nightly-reports',
        async () => {
          const { date } = this.clock.yesterday();
          const built = await this.reports.buildYesterday();
          this.logger.log(`Built ${built} daily reports`);
          await this.alerts.announce(date);
        },
        // Held a minute, so other copies firing at the same time skip it.
        { holdMs: 60_000, timeoutMs: 30 * 60_000 },
      );
    } catch (error) {
      this.logger.error('Nightly reports failed', error as Error);
    }
  }
}
