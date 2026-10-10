import { Injectable, UnauthorizedException } from '@nestjs/common';
import { Role } from '@prisma/client';
import { normaliseEmail } from '../core/email';
import { PrismaService } from '../core/prisma.service';
import { toUserDto, UserDto } from '../users/user.dto';
import { verifyPassword } from './passwords';
import { IssuedTokens, TokenService } from './token.service';

export interface Session extends IssuedTokens {
  user: UserDto;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tokens: TokenService,
  ) {}

  /** Signs in with email and password. [role], when given, is required. */
  async login(email: string, password: string, role?: Role): Promise<Session> {
    const user = await this.prisma.user.findUnique({
      where: { email: normaliseEmail(email) },
    });
    const ok =
      !!user &&
      user.isActive &&
      (await verifyPassword(user.passwordHash, password)) &&
      (!role || user.role === role);
    if (!ok) throw new UnauthorizedException('Invalid email or password');
    return { user: toUserDto(user), ...(await this.tokens.issue(user)) };
  }

  async refresh(refreshToken: string): Promise<Session> {
    const rotated = await this.tokens.rotate(refreshToken);
    if (!rotated) throw new UnauthorizedException('Session expired');
    return { user: toUserDto(rotated.user), ...rotated.tokens };
  }

  logout(refreshToken: string): Promise<void> {
    return this.tokens.revoke(refreshToken);
  }
}
