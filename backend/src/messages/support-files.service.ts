import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { AppConfig } from '../core/app-config';
import { AttachmentInfo } from './conversation.dto';

/** The most a photo or video sent in a support chat may weigh: 5 MB. */
export const MAX_SUPPORT_FILE_BYTES = 5 * 1024 * 1024;

/** A file as it arrives in a multipart upload. */
export interface UploadedFile {
  buffer: Buffer;
  size: number;
  originalname: string;
}

/** A stored file's name: a random id and the extension of its kind. */
const STORED_NAME = /^[0-9a-f-]{36}\.(jpg|png|gif|webp|heic|mp4|mov)$/;

/** How long a link to a stored file is good for: to the end of tomorrow. */
const DAY_SECONDS = 24 * 3600;

interface Kind {
  contentType: string;
  ext: string;
}

/**
 * The photos and videos members send support from the app's chat
 * (SUPPORT_FILES_DIR), handed out as signed links an image or a video
 * player opens without a token. Only what is really a photo or a video,
 * by its first bytes, is kept, whatever it says it is.
 */
@Injectable()
export class SupportFilesService {
  constructor(private readonly config: AppConfig) {}

  get dir(): string {
    return this.config.supportFilesDir;
  }

  /** Keeps [file], refusing anything that is not a photo or a video. */
  async save(file: UploadedFile | undefined): Promise<AttachmentInfo> {
    if (!file || file.size === 0) throw new BadRequestException('Choose a photo or a video to send');
    // multer stops at the limit already; this holds for any other way in.
    if (file.size > MAX_SUPPORT_FILE_BYTES) throw new BadRequestException('Photos and videos can be up to 5 MB');
    const kind = kindOf(file.buffer);
    if (!kind) throw new BadRequestException('Only photos and videos can be sent');
    const name = `${randomUUID()}.${kind.ext}`;
    await mkdir(this.dir, { recursive: true });
    await writeFile(join(this.dir, name), file.buffer);
    return {
      filename: cleanName(file.originalname, kind.ext),
      contentType: kind.contentType,
      size: file.size,
      file: name,
    };
  }

  /**
   * A link to [file], good until the end of tomorrow: the same all day, so
   * the app and the browser keep what they loaded rather than fetching it
   * again each time the chat is read.
   */
  link(file: string): string {
    const exp = (Math.floor(Date.now() / 1000 / DAY_SECONDS) + 2) * DAY_SECONDS;
    return `/support-files/${file}?exp=${exp}&sig=${this.sign(file, exp)}`;
  }

  /** Whether [sig] is this server's signature of [file] until [exp], not yet passed. */
  verify(file: string, exp: string, sig: string): boolean {
    const expires = Number(exp);
    const expected = Buffer.from(this.sign(file, expires));
    const given = Buffer.from(String(sig ?? ''));
    return expires * 1000 > Date.now() && given.length === expected.length && timingSafeEqual(given, expected);
  }

  assertExists(file: string): void {
    if (!STORED_NAME.test(file) || !existsSync(join(this.dir, file))) {
      throw new NotFoundException('File not found');
    }
  }

  private sign(file: string, exp: number): string {
    return createHmac('sha256', `support-files:${this.config.jwtAccessSecret}`)
      .update(`${file}:${exp}`)
      .digest('base64url');
  }
}

/** The attachments of a message, each kept one with its link. */
export function withLinks(
  attachments: unknown,
  files: SupportFilesService,
): (AttachmentInfo & { url: string | null })[] {
  return (attachments as AttachmentInfo[]).map((a) => ({ ...a, url: a.file ? files.link(a.file) : null }));
}

/** What [data] is, by its first bytes: one of the photos and videos a phone takes. */
export function kindOf(data: Buffer): Kind | null {
  const at = (offset: number, text: string) => data.toString('latin1', offset, offset + text.length) === text;
  if (data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) return { contentType: 'image/jpeg', ext: 'jpg' };
  if (at(0, '\x89PNG\r\n\x1a\n')) return { contentType: 'image/png', ext: 'png' };
  if (at(0, 'GIF87a') || at(0, 'GIF89a')) return { contentType: 'image/gif', ext: 'gif' };
  if (at(0, 'RIFF') && at(8, 'WEBP')) return { contentType: 'image/webp', ext: 'webp' };
  // ISO media: an iPhone's HEIC photos, and MP4 and QuickTime videos.
  if (at(4, 'ftyp')) {
    const brand = data.toString('latin1', 8, 12);
    if (['heic', 'heix', 'heim', 'heis', 'mif1', 'msf1'].includes(brand)) {
      return { contentType: 'image/heic', ext: 'heic' };
    }
    if (brand === 'qt  ') return { contentType: 'video/quicktime', ext: 'mov' };
    if (/^(isom|iso\d|mp4\d|mp41|mp42|avc1|M4V |3gp\d|3g2\w|dash|MSNV)$/.test(brand)) {
      return { contentType: 'video/mp4', ext: 'mp4' };
    }
  }
  return null;
}

/** [name] as the phone gave it, kept short and plain, or a name for the kind. */
function cleanName(name: string | undefined, ext: string): string {
  const plain = (name ?? '').replace(/[^\w.\- ]+/g, '').trim().slice(-120);
  return plain || `attachment.${ext}`;
}
