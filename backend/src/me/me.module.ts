import { Module } from '@nestjs/common';
import { DaysModule } from '../days/days.module';
import { HorsesModule } from '../horses/horses.module';
import { MediaModule } from '../media/media.module';
import { RecordingsModule } from '../recordings/recordings.module';
import { ReportsModule } from '../reports/reports.module';
import { UsersModule } from '../users/users.module';
import { MeController } from './me.controller';

/** The mobile app's read API (/me/...): only ever the caller's own horses. */
@Module({
  imports: [UsersModule, HorsesModule, DaysModule, ReportsModule, MediaModule, RecordingsModule],
  controllers: [MeController],
})
export class MeModule {}
