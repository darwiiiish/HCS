import { Module } from '@nestjs/common';
import { HorsesModule } from '../horses/horses.module';
import { AdminDaysController } from './admin-days.controller';
import { DaysService } from './days.service';

/** A horse's day (the dashboard), computed live from its events. */
@Module({
  imports: [HorsesModule],
  controllers: [AdminDaysController],
  providers: [DaysService],
  exports: [DaysService],
})
export class DaysModule {}
