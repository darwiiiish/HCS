import { Module } from '@nestjs/common';
import { AppConfig } from '../core/app-config';
import { DaysModule } from '../days/days.module';
import { HorseFacesController } from './horse-faces.controller';
import { MeDevicesController } from './me-devices.controller';
import { PushService } from './push.service';
import { FcmPushTransport, LogPushTransport, PushTransport } from './push-transport';
import { ReportAlerts } from './report-alerts';
import { VitalAlerts } from './vital-alerts';

/**
 * Notifications to members' phones through Firebase Cloud Messaging, shown
 * even while the app is closed: a vital filled to 100%, and the daily
 * report filed. Without FIREBASE_* set, they are only logged.
 */
@Module({
  imports: [DaysModule],
  controllers: [MeDevicesController, HorseFacesController],
  providers: [
    PushService,
    VitalAlerts,
    ReportAlerts,
    {
      provide: PushTransport,
      inject: [AppConfig],
      useFactory: (config: AppConfig) => {
        const credentials = config.firebaseCredentials;
        return credentials ? new FcmPushTransport(credentials) : new LogPushTransport();
      },
    },
  ],
  exports: [PushService, VitalAlerts, ReportAlerts],
})
export class PushModule {}
