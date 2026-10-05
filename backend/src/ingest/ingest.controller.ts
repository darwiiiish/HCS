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
import { Request } from 'express';
import { CAMERA_KEY_HEADER, CameraKeyGuard, cameraOf } from '../cameras/camera-key.guard';
import { Public } from '../common/decorators';
import { IngestBatchDto, IngestResult } from './event.dto';
import { EventsService } from './events.service';

/**
 * Where the YOLO pipelines post what they saw. Authenticated by the key of
 * the camera the pipeline watches (Admin → Stalls & cameras), not by a
 * user's token.
 */
@ApiTags('ingest')
@ApiHeader({ name: CAMERA_KEY_HEADER, required: true })
@Public()
@SkipThrottle()
@UseGuards(CameraKeyGuard)
@Controller('ingest')
export class IngestController {
  constructor(private readonly events: EventsService) {}

  /** A batch of detections (up to 500). */
  @Post('events')
  @HttpCode(200)
  ingest(@Req() request: Request, @Body() body: IngestBatchDto): Promise<IngestResult> {
    return this.events.ingest(cameraOf(request), body);
  }

  /** "Still running", so admins can see a pipeline that has stopped. */
  @Post('heartbeat')
  @HttpCode(204)
  heartbeat(): void {
    // CameraKeyGuard has already recorded the camera's pipeline as seen.
  }
}
