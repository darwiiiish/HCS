import { Controller, Get, Param, Query, Res, UnauthorizedException } from '@nestjs/common';
import { ApiExcludeEndpoint } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Response } from 'express';
import { Public, Roles } from '../core/decorators';
import { LINK_TTL_SECONDS, RecordingsService } from './recordings.service';

/**
 * Playing the recordings of people's visits: an admin (or, through
 * /me/horses/:id/recordings, the horse's owner) asks for a signed link,
 * which the video player then streams without a token.
 */
@Controller()
export class RecordingsController {
  constructor(private readonly recordings: RecordingsService) {}

  @Roles(Role.admin)
  @Get('admin/recordings/:file')
  link(@Param('file') file: string): { url: string } {
    return this.recordings.link(file);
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
    if (!this.recordings.verify(file, exp, sig)) {
      throw new UnauthorizedException('This link has expired');
    }
    this.recordings.assertExists(file);
    res.sendFile(file, { root: this.recordings.dir, maxAge: LINK_TTL_SECONDS * 1000 });
  }
}
