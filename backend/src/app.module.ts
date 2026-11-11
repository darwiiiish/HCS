import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerModule } from '@nestjs/throttler';
import { AuthModule } from './auth/auth.module';
import { CamerasModule } from './cameras/cameras.module';
import { AppConfig } from './core/app-config';
import { CoreModule } from './core/core.module';
import { DaysModule } from './days/days.module';
import { EventsModule } from './events/events.module';
import { AppVersionController } from './app-version.controller';
import { HealthController } from './health.controller';
import { HorsesModule } from './horses/horses.module';
import { MediaModule } from './media/media.module';
import { MeModule } from './me/me.module';
import { MessagesModule } from './messages/messages.module';
import { PasswordResetModule } from './password-reset/password-reset.module';
import { PushModule } from './push/push.module';
import { RealtimeModule } from './realtime/realtime.module';
import { RecordingsModule } from './recordings/recordings.module';
import { ReportsModule } from './reports/reports.module';
import { ServerHealthModule } from './server-health/server-health.module';
import { StallsModule } from './stalls/stalls.module';
import { UsersModule } from './users/users.module';
import { VitalsModule } from './vitals/vitals.module';
import { VlmModule } from './vlm/vlm.module';

/**
 * The whole API, from the bottom up; each layer only uses the ones above
 * it. See backend/ARCHITECTURE.md for how a request travels through them.
 */
@Module({
  imports: [
    // Plumbing: environment, database, club calendar, timers, rate limits.
    CoreModule,
    ScheduleModule.forRoot(),
    ThrottlerModule.forRootAsync({
      inject: [AppConfig],
      useFactory: (config: AppConfig) => [
        { ttl: 60_000, limit: config.rateLimitPerMinute },
      ],
    }),

    // Who is calling (every route), and telling open clients what changed.
    AuthModule,
    RealtimeModule,

    // The stable, as admins manage it.
    UsersModule,
    StallsModule,
    HorsesModule,
    CamerasModule,
    MediaModule, // live video through the relay

    // What horses did, and what is made of it.
    EventsModule, // YOLO ingest + admin corrections
    RecordingsModule, // recordings of visits
    VlmModule, // admins test a VLM on a camera's frame
    VitalsModule, // the four vitals' goals and sources, as the stable sets them
    DaysModule, // a day, live
    ReportsModule, // finished days, filed

    // The mobile app's reads, and notifications to members' phones.
    MeModule,
    PushModule,

    // Whoever contacts the club, and the club's replies: the admin Inbox.
    MessagesModule,

    // Forgot password: needs the users to reset and the mail to send.
    PasswordResetModule,

    // The server itself, for admins: the Server health tab.
    ServerHealthModule,
  ],
  controllers: [HealthController, AppVersionController],
})
export class AppModule {}
