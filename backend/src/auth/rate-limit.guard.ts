import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { sha256 } from '../core/crypto';
import { normaliseEmail } from '../core/email';

/**
 * Rate limits counted per member, not per IP address. Phones on a mobile
 * network share a handful of public addresses (carrier NAT), so counting by
 * address would let strangers on the same carrier use up each other's
 * limit. Runs after AccessGuard (see AuthModule), so a signed-in request
 * already names its user.
 *
 * Who a request is counted against:
 * - signed in: the user;
 * - signing in: the email being tried, so guessing one account's password
 *   is slowed down wherever the guesses come from;
 * - refreshing or signing out: that session's refresh token;
 * - the public contact form: the caller's address, since the email there is
 *   whoever the sender types, and counting by it would let one sender mail
 *   as many different people as they like through HCS;
 * - anything else: the caller's address (through the gateway, TRUST_PROXY).
 */
@Injectable()
export class RateLimitGuard extends ThrottlerGuard {
  protected override async getTracker(req: Record<string, any>): Promise<string> {
    const userId: unknown = req.user?.id;
    if (typeof userId === 'string') return `user:${userId}`;

    if (isContactForm(req)) return `ip:${req.ip}`;

    const email: unknown = req.body?.email;
    if (typeof email === 'string' && email.trim()) {
      return `email:${normaliseEmail(email)}`;
    }
    const refreshToken: unknown = req.body?.refreshToken;
    if (typeof refreshToken === 'string' && refreshToken) {
      return `session:${sha256(refreshToken).slice(0, 32)}`;
    }
    return `ip:${req.ip}`;
  }
}

/** The landing page's and the app's Request Access form: POST /contact. */
export function isContactForm(req: Record<string, any>): boolean {
  return req.method === 'POST' && req.route?.path === '/contact';
}
