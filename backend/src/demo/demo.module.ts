import { Module } from '@nestjs/common';
import { ReportsModule } from '../reports/reports.module';
import { DemoFeed } from './demo-feed';

/**
 * Demo members (DEMO_MEMBER_EMAILS): their horses live a made-up day, so a
 * store reviewer signing in always finds a dashboard and reports to look at.
 */
@Module({
  imports: [ReportsModule],
  providers: [DemoFeed],
})
export class DemoModule {}
