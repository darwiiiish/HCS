import { Module } from '@nestjs/common';
import { ReportsModule } from '../reports/reports.module';
import { CamerasModule } from '../cameras/cameras.module';
import { AdminEventsController } from './admin-events.controller';
import { EventsService } from './events.service';
import { IngestController } from './ingest.controller';

@Module({
  imports: [ReportsModule, CamerasModule],
  controllers: [IngestController, AdminEventsController],
  providers: [EventsService],
})
export class IngestModule {}
