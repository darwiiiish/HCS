import { Controller, Get, NotFoundException, Param, Res } from '@nestjs/common';
import { ApiExcludeEndpoint } from '@nestjs/swagger';
import { CoatPreset } from '@prisma/client';
import { Response } from 'express';
import { join } from 'node:path';
import { Public } from '../core/decorators';

/**
 * The face of the horse in each coat (assets/faces/<coat>.jpg, rendered by
 * tool/render_horse_faces.py), which sits beside the horse's notifications.
 * Public, because the phone fetches it with no sign-in, through Firebase or
 * Apple, to show a notification that arrives while the app is closed.
 */
export const FACES_DIR = join(__dirname, '..', '..', 'assets', 'faces');

/** A week: the faces change only with a new render. */
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

@Controller('faces')
export class HorseFacesController {
  @Public()
  @ApiExcludeEndpoint()
  @Get(':file')
  face(@Param('file') file: string, @Res() res: Response): void {
    const coat = /^([a-z_]+)\.jpg$/.exec(file)?.[1];
    if (!coat || !(Object.values(CoatPreset) as string[]).includes(coat)) {
      throw new NotFoundException('No such face');
    }
    res.sendFile(file, { root: FACES_DIR, maxAge: MAX_AGE_MS });
  }
}
