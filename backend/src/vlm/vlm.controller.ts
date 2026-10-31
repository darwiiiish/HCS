import {
  BadRequestException,
  Body,
  Controller,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import { Role } from '@prisma/client';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { Roles } from '../core/decorators';
import { FrameType, VlmService } from './vlm.service';

const FRAME_TYPES: FrameType[] = ['image/jpeg', 'image/png', 'image/webp'];
/** The Claude API takes images up to 5 MB. */
const MAX_FRAME_BYTES = 5 * 1024 * 1024;

export class VlmCheckDto {
  /** "live": grabbed from the feed now; "upload": a picture the admin chose. */
  @IsOptional()
  @IsIn(['live', 'upload'])
  source?: 'live' | 'upload';

  /** What the admin expects or wants asked, passed on to the model. */
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}

@Roles(Role.admin)
@Controller('admin/cameras')
export class VlmController {
  constructor(private readonly vlm: VlmService) {}

  /**
   * Reads one frame of the camera (multipart, field "frame") with a
   * vision-language model and returns its verdict next to YOLO's.
   */
  @Post(':id/vlm-check')
  @HttpCode(200)
  // Each call costs money: a handful a minute is plenty for testing.
  @Throttle({ default: { ttl: 60_000, limit: 20 } })
  @UseInterceptors(FileInterceptor('frame', { limits: { fileSize: MAX_FRAME_BYTES, files: 1 } }))
  check(
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFile() frame: { buffer: Buffer; mimetype: string } | undefined,
    @Body() body: VlmCheckDto,
  ) {
    if (!frame) throw new BadRequestException('Send the picture as the "frame" field.');
    if (!FRAME_TYPES.includes(frame.mimetype as FrameType)) {
      throw new BadRequestException('The frame must be a JPEG, PNG or WebP picture.');
    }
    return this.vlm.check(
      id,
      { data: frame.buffer, type: frame.mimetype as FrameType },
      { source: body.source ?? 'live', note: body.note },
    );
  }
}
