import { createHash, randomBytes } from 'node:crypto';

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
