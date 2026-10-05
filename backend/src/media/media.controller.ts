import {
  Body,
  Controller,
  HttpCode,
  Post,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { Public } from '../common/decorators';
import { MediaAuthRequest, MediaService } from './media.service';

/** What the media relay calls; nothing else should. */
@ApiExcludeController()
@Public()
@SkipThrottle()
@Controller('media')
export class MediaController {
  constructor(private readonly media: MediaService) {}

  /** The relay's `authHTTPAddress`: 200 lets the request through. */
  @Post('auth')
  @HttpCode(200)
  async auth(@Body() body: MediaAuthRequest): Promise<void> {
    if (!(await this.media.authorize(body ?? {}))) throw new UnauthorizedException();
  }
}
