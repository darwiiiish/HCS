import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { ReportsService } from './reports.service';

/** Files yesterday's reports shortly after the club's midnight. */
@Injectable()
export class ReportsScheduler {
  private readonly logger = new Logger(ReportsScheduler.name);

  constructor(private readonly reports: ReportsService) {}

  @Cron('15 0 * * *', {
    name: 'nightly-reports',
    timeZone: process.env.CLUB_TIMEZONE || 'UTC',
  })
  async nightly(): Promise<void> {
    const built = await this.reports.buildYesterday();
    this.logger.log(`Built ${built} daily reports`);
  }
}
