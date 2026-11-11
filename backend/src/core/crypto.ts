import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

/** A URL-safe random secret: refresh tokens and vision API keys. */
export function randomSecret(bytes = 32): string {
  return randomBytes(bytes).toString('base64url');
}

/**
 * Hash for high-entropy secrets that are looked up by value (refresh tokens,
 * API keys). They are random, so a fast hash is enough; passwords use argon2.
 */
export function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

/**
 * [value] encrypted with a key made from [secret] (AES-256-GCM), as
 * `iv.tag.data` in base64url: for a secret the server must be able to hand
 * back later, such as a camera's key to the vision pipeline.
 */
export function seal(value: string, secret: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', sealKey(secret), iv);
  const data = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return [iv, cipher.getAuthTag(), data].map((part) => part.toString('base64url')).join('.');
}

/** What [seal] sealed; null when it was sealed with another secret, or altered. */
export function unseal(sealed: string, secret: string): string | null {
  try {
    const [iv, tag, data] = sealed.split('.').map((part) => Buffer.from(part, 'base64url'));
    const decipher = createDecipheriv('aes-256-gcm', sealKey(secret), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
  } catch {
    return null;
  }
}

function sealKey(secret: string): Buffer {
  return createHash('sha256').update(secret).digest();
}
