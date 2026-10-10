import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Role } from '@prisma/client';
import { Public } from '../core/decorators';
import { LoginDto, RefreshDto } from './auth.dto';
import { AuthService } from './auth.service';

/** Sign-in attempts per minute, per email (see RateLimitGuard). */
const SIGN_IN_LIMIT = { default: { limit: 10, ttl: 60_000 } };
/** Refreshes per minute, per session. */
const REFRESH_LIMIT = { default: { limit: 30, ttl: 60_000 } };

@Public()
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  /** Mobile sign-in: any active account. */
  @Throttle(SIGN_IN_LIMIT)
  @Post('login')
  @HttpCode(200)
  login(@Body() body: LoginDto) {
    return this.auth.login(body.email, body.password);
  }

  /** Admin website sign-in: admins only. */
  @Throttle(SIGN_IN_LIMIT)
  @Post('admin/login')
  @HttpCode(200)
  adminLogin(@Body() body: LoginDto) {
    return this.auth.login(body.email, body.password, Role.admin);
  }

  @Throttle(REFRESH_LIMIT)
  @Post('refresh')
  @HttpCode(200)
  refresh(@Body() body: RefreshDto) {
    return this.auth.refresh(body.refreshToken);
  }

  @Post('logout')
  @HttpCode(204)
  async logout(@Body() body: RefreshDto): Promise<void> {
    await this.auth.logout(body.refreshToken);
  }
}
