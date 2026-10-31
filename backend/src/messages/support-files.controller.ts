import { Controller, Get, Param, Query, Res, UnauthorizedException } from '@nestjs/common';
import { ApiExcludeEndpoint } from '@nestjs/swagger';
import { Response } from 'express';
import { Public } from '../core/decorators';
import { SupportFilesService } from './support-files.service';

/**
 * The photos and videos members send support, opened from the signed
 * links the chat and the Inbox carry, by an image or a video player that
 * sends no token.
 */
@Controller()
export class SupportFilesController {
  constructor(private readonly files: SupportFilesService) {}

  @Public()
  @ApiExcludeEndpoint()
  @Get('support-files/:file')
  open(
    @Param('file') file: string,
    @Query('exp') exp: string,
    @Query('sig') sig: string,
    @Res() res: Response,
  ): void {
    if (!this.files.verify(file, exp, sig)) {
      throw new UnauthorizedException('This link has expired');
    }
    this.files.assertExists(file);
    res.sendFile(file, {
      root: this.files.dir,
      // Kept by the phone and the browser until the link runs out.
      maxAge: Math.max(0, Number(exp) * 1000 - Date.now()),
      immutable: true,
      headers: {
        'X-Content-Type-Options': 'nosniff',
        'Content-Disposition': 'inline',
        // Shown by the admin website, on another address than the API's.
        'Cross-Origin-Resource-Policy': 'cross-origin',
      },
    });
  }
}
