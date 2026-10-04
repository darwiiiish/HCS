import { Module } from '@nestjs/common';
import { DaysModule } from '../days/days.module';
import { HorsesModule } from '../horses/horses.module';
import { AdminReportsController } from './admin-reports.controller';
import { ReportsScheduler } from './reports.scheduler';
import { ReportsService } from './reports.service';

@Module({
  imports: [DaysModule, HorsesModule],
  controllers: [AdminReportsController],
  providers: [ReportsService, ReportsScheduler],
  exports: [ReportsService],
})
export class ReportsModule {}
