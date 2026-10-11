import { Module } from '@nestjs/common';
import { CamerasModule } from '../cameras/cameras.module';
import { ReportsModule } from '../reports/reports.module';
import { AdminEventsController } from './admin-events.controller';
import { EventsService } from './events.service';
import { RecordingsController } from '../recordings/recordings.controller';
import { IngestController } from './ingest.controller';

/**
 * What horses did (horse_events): posted by the YOLO pipelines
 * (IngestController, with a camera's key) or recorded by admins
 * (AdminEventsController). Storing one tells the owner's app, and rebuilds
 * the report of a day that is already over.
 */
@Module({
  imports: [ReportsModule, CamerasModule],
  controllers: [IngestController, AdminEventsController, RecordingsController],
  providers: [EventsService],
})
export class EventsModule {}
