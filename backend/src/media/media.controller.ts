import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  Header,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { Public } from '../common/decorators';
import { MediaAuthRequest, MediaService } from './media.service';

export const MEDIA_SECRET_HEADER = 'x-media-secret';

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

  /** The camera's RTSP address, when the relay starts pulling it. */
  @Get('source/:cameraId')
  @Header('Content-Type', 'text/plain')
  async source(
    @Param('cameraId', ParseUUIDPipe) cameraId: string,
    @Headers(MEDIA_SECRET_HEADER) secret?: string,
  ): Promise<string> {
    const url = await this.media.sourceOf(cameraId, secret);
    if (!url) throw new NotFoundException();
    return url;
  }
}
