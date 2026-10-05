import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { MediaRelayService } from './media-relay.service';
import { MediaController } from './media.controller';
import { MediaService } from './media.service';

@Module({
  imports: [JwtModule.register({})],
  controllers: [MediaController],
  providers: [MediaService, MediaRelayService],
  exports: [MediaService, MediaRelayService],
})
export class MediaModule {}
