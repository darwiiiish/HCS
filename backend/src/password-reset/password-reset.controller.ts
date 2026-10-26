import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Public } from '../core/decorators';
import {
  CheckResetCodeDto,
  ForgotPasswordDto,
  ResetPasswordWithCodeDto,
} from './password-reset.dto';
import { PasswordResetService } from './password-reset.service';

/** Codes emailed per 10 minutes to one address (see RateLimitGuard). */
const ASK_LIMIT = { default: { limit: 5, ttl: 10 * 60_000 } };
/** Codes tried per minute against one address. */
const TRY_LIMIT = { default: { limit: 10, ttl: 60_000 } };

/** Forgot password, as the app's sign-in screen walks a member through it. */
@Public()
@Controller('auth')
export class PasswordResetController {
  constructor(private readonly reset: PasswordResetService) {}

  /** Emails a code. The same answer whether or not the address is a member's. */
  @Throttle(ASK_LIMIT)
  @Post('forgot-password')
  @HttpCode(204)
  async forgot(@Body() body: ForgotPasswordDto): Promise<void> {
    await this.reset.request(body.email);
  }

  /** Whether the code is right, before the member picks a password. */
  @Throttle(TRY_LIMIT)
  @Post('forgot-password/check')
  @HttpCode(204)
  async check(@Body() body: CheckResetCodeDto): Promise<void> {
    await this.reset.check(body.email, body.code);
  }

  @Throttle(TRY_LIMIT)
  @Post('reset-password')
  @HttpCode(204)
  async resetPassword(@Body() body: ResetPasswordWithCodeDto): Promise<void> {
    await this.reset.reset(body.email, body.code, body.password);
  }
}
