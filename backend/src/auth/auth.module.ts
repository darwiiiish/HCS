import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { AccessGuard } from './access.guard';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { RateLimitGuard } from './rate-limit.guard';
import { TokenService } from './token.service';

/**
 * Sign-in, refresh and sign-out, and the two guards every route passes
 * through: AccessGuard (a bearer token, unless @Public()), then
 * RateLimitGuard (per user). TokenService is
 * exported for the two other places that read tokens or end sessions:
 * the socket gateway and user management.
 */
@Module({
  imports: [JwtModule.register({})],
  controllers: [AuthController],
  providers: [
    AuthService,
    TokenService,
    // In this order: rate limits are counted per user, so they run once
    // AccessGuard has said who the user is.
    { provide: APP_GUARD, useClass: AccessGuard },
    { provide: APP_GUARD, useClass: RateLimitGuard },
  ],
  exports: [TokenService],
})
export class AuthModule {}
