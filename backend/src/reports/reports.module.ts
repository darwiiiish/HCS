import { Module } from '@nestjs/common';
import { DaysModule } from '../days/days.module';
import { HorsesModule } from '../horses/horses.module';
import { PushModule } from '../push/push.module';
import { RecordingsModule } from '../recordings/recordings.module';
import { AdminReportsController } from './admin-reports.controller';
import { ReportsScheduler } from './reports.scheduler';
import { ReportsService } from './reports.service';

/**
 * Daily reports (the folio): built from a horse's finished day, nightly
 * and on late detections; today's is built live. Admins may reword them.
 */
@Module({
  imports: [DaysModule, HorsesModule, RecordingsModule, PushModule],
  controllers: [AdminReportsController],
  providers: [ReportsService, ReportsScheduler],
  exports: [ReportsService],
})
export class ReportsModule {}
