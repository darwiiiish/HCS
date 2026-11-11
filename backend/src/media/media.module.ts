import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { MediaRelayService } from './media-relay.service';
import { MediaController } from './media.controller';
import { MediaService } from './media.service';
import { RelayClient } from './relay-client';

/**
 * The API's side of the media relay (the `media` container):
 * - MediaRelayService tells the relay which cameras exist, through
 *   RelayClient (its control API);
 * - MediaService hands viewers tickets, and answers the relay's
 *   "may they watch?" (POST /media/auth, MediaController).
 */
@Module({
  imports: [JwtModule.register({})],
  controllers: [MediaController],
  providers: [MediaService, MediaRelayService, RelayClient],
  exports: [MediaService, MediaRelayService, RelayClient],
})
export class MediaModule {}
