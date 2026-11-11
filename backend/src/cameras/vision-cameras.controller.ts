import { timingSafeEqual } from 'node:crypto';
import { Controller, Get, Headers, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { AppConfig } from '../core/app-config';
import { Public } from '../core/decorators';
import { VisionCameraDto } from './camera.dto';
import { CamerasService } from './cameras.service';

export const VISION_TOKEN_HEADER = 'x-vision-token';

/**
 * Where the vision pipeline asks which cameras to watch, every minute, so
 * a camera given a YOLO key in the admin website is watched without
 * touching the server. Only the pipeline may ask: each request must carry
 * VISION_TOKEN in the X-Vision-Token header.
 */
@ApiExcludeController()
@Public()
@SkipThrottle()
@Controller('vision')
export class VisionCamerasController {
  constructor(
    private readonly config: AppConfig,
    private readonly cameras: CamerasService,
  ) {}

  @Get('cameras')
  async list(@Headers(VISION_TOKEN_HEADER) token: string | undefined): Promise<VisionCameraDto[]> {
    this.authorise(token);
    return this.cameras.watched();
  }

  private authorise(token: string | undefined): void {
    const expected = this.config.visionToken;
    // Not set up: as if the route did not exist.
    if (!expected) throw new NotFoundException();
    const given = Buffer.from(token ?? '');
    const wanted = Buffer.from(expected);
    if (given.length !== wanted.length || !timingSafeEqual(given, wanted)) {
      throw new UnauthorizedException('Not the vision pipeline');
    }
  }
}
