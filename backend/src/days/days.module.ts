import { Module } from '@nestjs/common';
import { HorsesModule } from '../horses/horses.module';
import { VitalsModule } from '../vitals/vitals.module';
import { AdminDaysController } from './admin-days.controller';
import { DaysService } from './days.service';
import { VisionWatch } from './vision-watch';

/**
 * A horse's day (the dashboard), computed live from its events, and kept
 * live as it changes by itself (VisionWatch).
 */
@Module({
  imports: [HorsesModule, VitalsModule],
  controllers: [AdminDaysController],
  providers: [DaysService, VisionWatch],
  exports: [DaysService],
})
export class DaysModule {}
