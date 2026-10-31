import { kindOf } from './support-files.service';

/** [head] followed by some bytes, as the start of a file. */
const file = (head: string | number[]) =>
  Buffer.concat([typeof head === 'string' ? Buffer.from(head, 'latin1') : Buffer.from(head), Buffer.alloc(64)]);

describe('kindOf', () => {
  it('knows the photos a phone takes', () => {
    expect(kindOf(file([0xff, 0xd8, 0xff, 0xe1]))?.contentType).toBe('image/jpeg');
    expect(kindOf(file('\x89PNG\r\n\x1a\n'))?.contentType).toBe('image/png');
    expect(kindOf(file('GIF89a'))?.contentType).toBe('image/gif');
    expect(kindOf(file('RIFF\x00\x00\x00\x00WEBPVP8 '))?.contentType).toBe('image/webp');
    expect(kindOf(file('\x00\x00\x00\x18ftypheic'))?.contentType).toBe('image/heic');
  });

  it('knows the videos a phone records', () => {
    expect(kindOf(file('\x00\x00\x00\x14ftypqt  '))).toEqual({ contentType: 'video/quicktime', ext: 'mov' });
    expect(kindOf(file('\x00\x00\x00\x18ftypmp42'))).toEqual({ contentType: 'video/mp4', ext: 'mp4' });
    expect(kindOf(file('\x00\x00\x00\x18ftypisom'))?.contentType).toBe('video/mp4');
    expect(kindOf(file('\x00\x00\x00\x18ftyp3gp4'))?.contentType).toBe('video/mp4');
  });

  it('refuses anything else, whatever it is called', () => {
    expect(kindOf(file('<html><script>'))).toBeNull();
    expect(kindOf(file('%PDF-1.7'))).toBeNull();
    expect(kindOf(file('PK\x03\x04'))).toBeNull();
    expect(kindOf(file('\x00\x00\x00\x18ftypM4A '))).toBeNull();
    expect(kindOf(Buffer.alloc(0))).toBeNull();
  });
});
