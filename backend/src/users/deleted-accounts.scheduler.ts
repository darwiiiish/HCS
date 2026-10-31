import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { SchedulerRegistry } from '@nestjs/schedule';
import { CronJob } from 'cron';
import { JobLock } from '../core/job-lock';
import { UsersService } from './users.service';

/** Every hour, five minutes past (cron's first field is the second). */
export const PURGE_AT = '0 5 * * * *';

/**
 * Deletes for good the accounts members deleted from the app once the days
 * they were kept for are up (UsersService.purgeDeleted). Hourly, so one is
 * gone within the hour it is due. With several copies of the API, only one
 * runs it (JobLock).
 */
@Injectable()
export class DeletedAccountsScheduler implements OnApplicationBootstrap {
  private readonly logger = new Logger(DeletedAccountsScheduler.name);

  constructor(
    private readonly users: UsersService,
    private readonly scheduler: SchedulerRegistry,
    private readonly lock: JobLock,
  ) {}

  onApplicationBootstrap(): void {
    const job = CronJob.from({ cronTime: PURGE_AT, onTick: () => this.purge() });
    this.scheduler.addCronJob('purge-deleted-accounts', job);
    job.start();
  }

  async purge(): Promise<void> {
    try {
      await this.lock.run(
        'purge-deleted-accounts',
        async () => {
          const purged = await this.users.purgeDeleted();
          if (purged) this.logger.log(`Deleted ${purged} accounts for good`);
        },
        // Held a minute, so other copies firing at the same time skip it.
        { holdMs: 60_000 },
      );
    } catch (error) {
      this.logger.error('Deleting accounts for good failed', error as Error);
    }
  }
}
