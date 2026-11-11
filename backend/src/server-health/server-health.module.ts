import { Module } from '@nestjs/common';
import { MediaModule } from '../media/media.module';
import { ServerHealthController } from './server-health.controller';
import { ServerHealthService } from './server-health.service';

/** The admin website's Server health and System tabs. */
@Module({
  imports: [MediaModule],
  controllers: [ServerHealthController],
  providers: [ServerHealthService],
})
export class ServerHealthModule {}
