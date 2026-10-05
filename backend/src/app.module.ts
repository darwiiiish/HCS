import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AuthModule } from './auth/auth.module';
import { CamerasModule } from './cameras/cameras.module';
import { CommonModule } from './common/common.module';
import { AppConfigModule } from './config/config.module';
import { DaysModule } from './days/days.module';
import { HealthController } from './health.controller';
import { HorsesModule } from './horses/horses.module';
import { IngestModule } from './ingest/ingest.module';
import { MediaModule } from './media/media.module';
import { MeModule } from './me/me.module';
import { PrismaModule } from './prisma/prisma.module';
import { RealtimeModule } from './realtime/realtime.module';
import { ReportsModule } from './reports/reports.module';
import { StallsModule } from './stalls/stalls.module';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    AppConfigModule,
    PrismaModule,
    CommonModule,
    ScheduleModule.forRoot(),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 300 }]),
    RealtimeModule,
    AuthModule,
    UsersModule,
    StallsModule,
    HorsesModule,
    DaysModule,
    ReportsModule,
    CamerasModule,
    MediaModule,
    IngestModule,
    MeModule,
  ],
  controllers: [HealthController],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
