import {
  Body,
  Controller,
  HttpCode,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiHeader, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { VisionSource } from '@prisma/client';
import { Request } from 'express';
import { Public } from '../common/decorators';
import { VISION_KEY_HEADER, VisionKeyGuard } from '../vision/vision-key.guard';
import { IngestBatchDto, IngestResult } from './event.dto';
import { EventsService } from './events.service';

/**
 * Where the YOLO pipelines post what they saw. Authenticated by API key
 * (created under Admin → Vision sources), not by a user's token.
 */
@ApiTags('ingest')
@ApiHeader({ name: VISION_KEY_HEADER, required: true })
@Public()
@SkipThrottle()
@UseGuards(VisionKeyGuard)
@Controller('ingest')
export class IngestController {
  constructor(private readonly events: EventsService) {}

  /** A batch of detections (up to 500). */
  @Post('events')
  @HttpCode(200)
  ingest(@Req() request: Request, @Body() body: IngestBatchDto): Promise<IngestResult> {
    return this.events.ingest(sourceOf(request), body);
  }

  /** "Still running", so admins can see a pipeline that has stopped. */
  @Post('heartbeat')
  @HttpCode(204)
  heartbeat(): void {
    // VisionKeyGuard has already recorded the source as seen.
  }
}

function sourceOf(request: Request): VisionSource {
  return (request as Request & { visionSource: VisionSource }).visionSource;
}
