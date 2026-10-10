import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Prisma, User } from '@prisma/client';
import { AccessTokenPayload, AuthUser } from '../core/auth-user';
import { AppConfig } from '../core/app-config';
import { randomSecret, sha256 } from '../core/crypto';
import { PrismaService } from '../core/prisma.service';

export interface IssuedTokens {
  accessToken: string;
  refreshToken: string;
  /** Seconds until [accessToken] expires. */
  expiresIn: number;
}

/**
 * Short-lived JWT access tokens and long-lived, rotating, opaque refresh
 * tokens (stored only as hashes). Shared by HTTP and the socket gateway.
 */
@Injectable()
export class TokenService {
  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
    private readonly config: AppConfig,
  ) {}

  async issue(user: User): Promise<IssuedTokens> {
    const payload: AccessTokenPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
    };
    const accessToken = await this.jwt.signAsync(payload, {
      secret: this.config.jwtAccessSecret,
      expiresIn: this.config.jwtAccessTtlSeconds,
    });
    const refreshToken = randomSecret(48);
    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: sha256(refreshToken),
        expiresAt: new Date(
          Date.now() + this.config.refreshTtlDays * 24 * 60 * 60 * 1000,
        ),
      },
    });
    return {
      accessToken,
      refreshToken,
      expiresIn: this.config.jwtAccessTtlSeconds,
    };
  }

  /** The active user [accessToken] belongs to, or null. */
  async authenticate(accessToken: string): Promise<AuthUser | null> {
    let payload: AccessTokenPayload;
    try {
      payload = await this.jwt.verifyAsync<AccessTokenPayload>(accessToken, {
        secret: this.config.jwtAccessSecret,
      });
    } catch {
      return null;
    }
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
    });
    if (!user || !user.isActive) return null;
    return { id: user.id, email: user.email, role: user.role };
  }

  /**
   * Swaps [refreshToken] for a fresh pair. A token that was already used is
   * treated as stolen: every session of its user is ended.
   */
  async rotate(
    refreshToken: string,
  ): Promise<{ user: User; tokens: IssuedTokens } | null> {
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: sha256(refreshToken) },
      include: { user: true },
    });
    if (!stored) return null;
    if (stored.revokedAt) {
      await this.revokeAll(stored.userId);
      return null;
    }
    if (stored.expiresAt < new Date() || !stored.user.isActive) return null;

    // Claimed with a conditional update, so two refreshes racing with the
    // same token cannot both succeed.
    const claimed = await this.revokeWhere({ id: stored.id });
    if (claimed === 0) return null;
    return { user: stored.user, tokens: await this.issue(stored.user) };
  }

  async revoke(refreshToken: string): Promise<void> {
    await this.revokeWhere({ tokenHash: sha256(refreshToken) });
  }

  async revokeAll(userId: string): Promise<void> {
    await this.revokeWhere({ userId });
  }

  /** Revokes the still-live refresh tokens matching [where]; how many. */
  private async revokeWhere(where: Prisma.RefreshTokenWhereInput): Promise<number> {
    const { count } = await this.prisma.refreshToken.updateMany({
      where: { ...where, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return count;
  }
}
