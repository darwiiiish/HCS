import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { randomInt, timingSafeEqual } from 'node:crypto';
import { sha256 } from '../core/crypto';
import { normaliseEmail } from '../core/email';
import { PrismaService } from '../core/prisma.service';
import { MailTransport } from '../messages/mail-transport';
import { UsersService } from '../users/users.service';
import { passwordResetEmail } from './password-reset-email';

export const CODE_LENGTH = 6;
/** How long an emailed code works. */
export const CODE_TTL_MINUTES = 10;
/** Checks made against one code, right or wrong, before it is thrown away. */
export const MAX_ATTEMPTS = 6;
/**
 * How long after a code is emailed before another is. Anyone can ask for a
 * code for any address, so without this a stranger could keep replacing a
 * member's code (and its attempts) before they typed it, and fill their inbox.
 */
export const RESEND_AFTER_SECONDS = 60;

const REFUSED = 'That code is wrong or has expired';

/**
 * Forgot password: an emailed code proves the member owns the address, and
 * with it they choose a new password. Asking never says whether the address
 * belongs to a member.
 */
@Injectable()
export class PasswordResetService {
  private readonly logger = new Logger(PasswordResetService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailTransport,
    private readonly users: UsersService,
  ) {}

  /**
   * Emails a fresh code to the member with [email], replacing any earlier
   * one. Does nothing for an address that is not an active member's, nor
   * within RESEND_AFTER_SECONDS of the last code (which still works), and
   * does not wait for the email to go.
   */
  async request(email: string): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { email: normaliseEmail(email) },
    });
    if (!user?.isActive) return;

    const earlier = await this.prisma.passwordReset.findUnique({ where: { userId: user.id } });
    if (earlier && Date.now() - earlier.createdAt.getTime() < RESEND_AFTER_SECONDS * 1000) return;

    const code = String(randomInt(10 ** CODE_LENGTH)).padStart(CODE_LENGTH, '0');
    const fields = {
      codeHash: hashCode(user.id, code),
      expiresAt: new Date(Date.now() + CODE_TTL_MINUTES * 60_000),
      attempts: 0,
      createdAt: new Date(),
    };
    await this.prisma.passwordReset.upsert({
      where: { userId: user.id },
      create: { userId: user.id, ...fields },
      update: fields,
    });

    const message = passwordResetEmail(user.language, user.fullName, code, CODE_TTL_MINUTES);
    void this.mail
      .send({ to: user.email, ...message })
      .catch((error) =>
        this.logger.error(`Password reset code for ${user.id} was not sent`, error as Error),
      );
  }

  /** Whether [code] is the one emailed to [email]; throws if it is not. */
  async check(email: string, code: string): Promise<void> {
    const userId = await this.checkCode(email, code);
    // A right code costs nothing, so typing it twice (here, then to reset) is
    // not held against the member.
    await this.prisma.passwordReset.updateMany({
      where: { userId },
      data: { attempts: { decrement: 1 } },
    });
  }

  /**
   * Sets [password] for the member with [email] if [code] is right, and
   * signs them out everywhere. A code works once.
   */
  async reset(email: string, code: string, password: string): Promise<void> {
    const userId = await this.checkCode(email, code);
    // Claimed first, so two requests with the same code cannot both win.
    const { count } = await this.prisma.passwordReset.deleteMany({ where: { userId } });
    if (count === 0) throw new BadRequestException(REFUSED);
    await this.users.resetPassword(userId, password);
  }

  /** The id of the member [code] was emailed to; counts the try. */
  private async checkCode(email: string, code: string): Promise<string> {
    const user = await this.prisma.user.findUnique({
      where: { email: normaliseEmail(email) },
    });
    if (!user?.isActive) throw new BadRequestException(REFUSED);

    // The try is counted before it is judged, so guesses made at once
    // cannot get more tries than the limit.
    const attempted = await this.prisma.passwordReset
      .update({
        where: { userId: user.id },
        data: { attempts: { increment: 1 } },
      })
      .catch(() => null);
    if (!attempted) throw new BadRequestException(REFUSED);

    const spent = attempted.expiresAt < new Date() || attempted.attempts > MAX_ATTEMPTS;
    const right = sameHash(attempted.codeHash, hashCode(user.id, code));
    if (spent || !right) {
      if (spent || attempted.attempts >= MAX_ATTEMPTS) {
        await this.prisma.passwordReset.deleteMany({ where: { userId: user.id } });
      }
      throw new BadRequestException(REFUSED);
    }
    return user.id;
  }
}

function hashCode(userId: string, code: string): string {
  return sha256(`${userId}:${code}`);
}

function sameHash(a: string, b: string): boolean {
  return timingSafeEqual(Buffer.from(a), Buffer.from(b));
}
