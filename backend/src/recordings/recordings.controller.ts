import {
  Controller,
  Get,
  NotFoundException,
  Param,
  Query,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiExcludeEndpoint } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { Response } from 'express';
import { AppConfig } from '../core/app-config';
import { Public, Roles } from '../core/decorators';
import { CLIP_NAME } from '../days/event-data';

/** How long a link to a recording plays for. */
const LINK_TTL_SECONDS = 15 * 60;

/**
 * The recordings the YOLO pipeline makes of people's visits to a stall
 * (RECORDINGS_DIR, shared with it). An admin asks for a link, signed and
 * short-lived, which a browser's video player can stream and seek without
 * sending a token.
 */
@Controller()
export class RecordingsController {
  constructor(private readonly config: AppConfig) {}

  @Roles(Role.admin)
  @Get('admin/recordings/:file')
  link(@Param('file') file: string): { url: string } {
    this.assertExists(file);
    const exp = Math.floor(Date.now() / 1000) + LINK_TTL_SECONDS;
    return { url: `/recordings/${file}?exp=${exp}&sig=${this.sign(file, exp)}` };
  }

  @Public()
  @ApiExcludeEndpoint()
  @Get('recordings/:file')
  play(
    @Param('file') file: string,
    @Query('exp') exp: string,
    @Query('sig') sig: string,
    @Res() res: Response,
  ): void {
    const expires = Number(exp);
    const expected = Buffer.from(this.sign(file, expires));
    const given = Buffer.from(String(sig ?? ''));
    if (
      !(expires * 1000 > Date.now()) ||
      given.length !== expected.length ||
      !timingSafeEqual(given, expected)
    ) {
      throw new UnauthorizedException('This link has expired');
    }
    this.assertExists(file);
    res.sendFile(file, { root: this.config.recordingsDir, maxAge: LINK_TTL_SECONDS * 1000 });
  }

  private assertExists(file: string): void {
    if (!CLIP_NAME.test(file) || !existsSync(join(this.config.recordingsDir, file))) {
      throw new NotFoundException('Recording not found');
    }
  }

  private sign(file: string, exp: number): string {
    return createHmac('sha256', `recordings:${this.config.jwtAccessSecret}`)
      .update(`${file}:${exp}`)
      .digest('base64url');
  }
}
