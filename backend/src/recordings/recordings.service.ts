import { Injectable, NotFoundException } from '@nestjs/common';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { AppConfig } from '../core/app-config';
import { CLIP_NAME } from '../days/event-data';

/** How long a link to a recording plays for. */
export const LINK_TTL_SECONDS = 15 * 60;

/**
 * The recordings the YOLO pipeline makes of people's visits to a stall
 * (RECORDINGS_DIR, shared with it), handed out as signed, short-lived links
 * a video player can stream and seek without sending a token.
 */
@Injectable()
export class RecordingsService {
  constructor(private readonly config: AppConfig) {}

  get dir(): string {
    return this.config.recordingsDir;
  }

  /** A link to [file] that plays for LINK_TTL_SECONDS. */
  link(file: string): { url: string } {
    this.assertExists(file);
    const exp = Math.floor(Date.now() / 1000) + LINK_TTL_SECONDS;
    return { url: `/recordings/${file}?exp=${exp}&sig=${this.sign(file, exp)}` };
  }

  /** Whether [sig] is this server's signature of [file] until [exp], not yet passed. */
  verify(file: string, exp: string, sig: string): boolean {
    const expires = Number(exp);
    const expected = Buffer.from(this.sign(file, expires));
    const given = Buffer.from(String(sig ?? ''));
    return (
      expires * 1000 > Date.now() &&
      given.length === expected.length &&
      timingSafeEqual(given, expected)
    );
  }

  assertExists(file: string): void {
    if (!CLIP_NAME.test(file) || !existsSync(join(this.dir, file))) {
      throw new NotFoundException('Recording not found');
    }
  }

  private sign(file: string, exp: number): string {
    return createHmac('sha256', `recordings:${this.config.jwtAccessSecret}`)
      .update(`${file}:${exp}`)
      .digest('base64url');
  }
}
