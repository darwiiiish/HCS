import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiHeader, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { Request } from 'express';
import { HeartbeatDto, SightDto } from '../cameras/camera.dto';
import { CAMERA_KEY_HEADER, CameraKeyGuard, cameraOf } from '../cameras/camera-key.guard';
import { CamerasService } from '../cameras/cameras.service';
import { Public } from '../core/decorators';
import { RealtimeService } from '../realtime/realtime.service';
import { AttachClipsDto, AttachClipsResult, IngestBatchDto, IngestResult } from './event.dto';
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
  constructor(
    private readonly events: EventsService,
    private readonly cameras: CamerasService,
    private readonly realtime: RealtimeService,
  ) {}

  /**
   * What one frame showed, every box with the settled status, about once a
   * second: passed to the admins watching the live video, not stored.
   */
  @Post('sight')
  @HttpCode(204)
  sight(@Req() request: Request, @Body() body: SightDto): void {
    this.realtime.cameraSight(cameraOf(request).id, body);
  }

  /** A batch of detections (up to 500). */
  @Post('events')
  @HttpCode(200)
  ingest(@Req() request: Request, @Body() body: IngestBatchDto): Promise<IngestResult> {
    return this.events.ingest(cameraOf(request), body);
  }

  /**
   * The video clips the pipeline has cut of detections it posted before
   * (up to 100), each attached to its detection by externalId.
   */
  @Post('clips')
  @HttpCode(200)
  attachClips(@Req() request: Request, @Body() body: AttachClipsDto): Promise<AttachClipsResult> {
    return this.events.attachClips(cameraOf(request), body);
  }

  /** What the pipeline needs to know about its camera: where the feeder and waterer are. */
  @Get('config')
  config(@Req() request: Request) {
    return { zones: cameraOf(request).zones };
  }

  /**
   * "Still running", so admins can see a pipeline that has stopped, with
   * what the camera sees right now (optional).
   */
  @Post('heartbeat')
  @HttpCode(204)
  async heartbeat(@Req() request: Request, @Body() body: HeartbeatDto): Promise<void> {
    // CameraKeyGuard has already recorded the camera's pipeline as seen.
    await this.cameras.report(cameraOf(request), body);
    // A horse new to the stall gets the posture the camera sees it in.
    await this.events.seePosture(cameraOf(request), body);
  }
}
