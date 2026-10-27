import { Injectable, NotFoundException } from '@nestjs/common';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { AppConfig } from '../core/app-config';
import { CLIP_NAME } from '../days/event-data';

/** A clip, or the thumbnail the pipeline saves beside it (same name, .jpg). */
const RECORDING_NAME = /^[\w-]+\.(mp4|jpg)$/;

/** The thumbnail of [clip]: its middle frame, saved beside it. */
export const thumbnailOf = (clip: string): string => clip.replace(/\.mp4$/, '.jpg');

/** How long a link to a recording plays for. */
export const LINK_TTL_SECONDS = 15 * 60;

/**
 * How long a report's link to a clip plays for: as long as the pipeline
 * keeps recordings (RECORDINGS_KEEP_DAYS, 14 days), so a report shared on
 * keeps working while its clips exist.
 */
export const SHARE_TTL_SECONDS = 14 * 24 * 3600;

/**
 * The clips the YOLO pipeline cuts of what it detects in a stall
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

  /**
   * A link to [file] that anyone can open to watch just the clip (or see
   * just its thumbnail), for SHARE_TTL_SECONDS; null when it is no longer
   * kept.
   */
  shareLink(file: string): string | null {
    if (!RECORDING_NAME.test(file) || !existsSync(join(this.dir, file))) return null;
    const exp = Math.floor(Date.now() / 1000) + SHARE_TTL_SECONDS;
    return `/recordings/${file}?exp=${exp}&sig=${this.sign(file, exp)}`;
  }

  /** A link to [clip]'s thumbnail; null when it has none. */
  thumbnailLink(clip: string): string | null {
    return CLIP_NAME.test(clip) ? this.shareLink(thumbnailOf(clip)) : null;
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
    if (!RECORDING_NAME.test(file) || !existsSync(join(this.dir, file))) {
      throw new NotFoundException('Recording not found');
    }
  }

  private sign(file: string, exp: number): string {
    return createHmac('sha256', `recordings:${this.config.jwtAccessSecret}`)
      .update(`${file}:${exp}`)
      .digest('base64url');
  }
}
