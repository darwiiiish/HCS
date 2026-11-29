import { Module } from '@nestjs/common';
import { MediaModule } from '../media/media.module';
import { ServerHealthController } from './server-health.controller';
import { ServerHealthService } from './server-health.service';
import { RebootControlService } from './reboot-control.service';

/** The admin website's Server health and System tabs. */
@Module({
  imports: [MediaModule],
  controllers: [ServerHealthController],
  providers: [ServerHealthService, RebootControlService],
})
export class ServerHealthModule {}
