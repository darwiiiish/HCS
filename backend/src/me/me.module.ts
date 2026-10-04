import { Module } from '@nestjs/common';
import { DaysModule } from '../days/days.module';
import { HorsesModule } from '../horses/horses.module';
import { ReportsModule } from '../reports/reports.module';
import { UsersModule } from '../users/users.module';
import { MeController } from './me.controller';

@Module({
  imports: [UsersModule, HorsesModule, DaysModule, ReportsModule],
  controllers: [MeController],
})
export class MeModule {}
