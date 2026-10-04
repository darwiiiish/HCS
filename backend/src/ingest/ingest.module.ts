import { Module } from '@nestjs/common';
import { ReportsModule } from '../reports/reports.module';
import { VisionModule } from '../vision/vision.module';
import { AdminEventsController } from './admin-events.controller';
import { EventsService } from './events.service';
import { IngestController } from './ingest.controller';

@Module({
  imports: [ReportsModule, VisionModule],
  controllers: [IngestController, AdminEventsController],
  providers: [EventsService],
})
export class IngestModule {}
