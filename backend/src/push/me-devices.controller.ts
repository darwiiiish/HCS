import { Body, Controller, Delete, HttpCode, Put } from '@nestjs/common';
import { DevicePlatform } from '@prisma/client';
import { IsEnum, IsString, MaxLength, MinLength } from 'class-validator';
import { AuthUser } from '../core/auth-user';
import { CurrentUser } from '../core/decorators';
import { PushService } from './push.service';

export class PushTokenDto {
  /** The phone's Firebase Cloud Messaging registration token. */
  @IsString()
  @MinLength(1)
  @MaxLength(4096)
  token: string;
}

export class RegisterDeviceDto extends PushTokenDto {
  @IsEnum(DevicePlatform)
  platform: DevicePlatform;
}

/**
 * The phone the app runs on, so HCS can notify its member while the app is
 * closed: registered on each sign-in (and whenever Firebase renews the
 * token), removed on signing out.
 */
@Controller('me/devices')
export class MeDevicesController {
  constructor(private readonly push: PushService) {}

  @Put()
  @HttpCode(204)
  async register(@CurrentUser() user: AuthUser, @Body() body: RegisterDeviceDto): Promise<void> {
    await this.push.register(user.id, body.token, body.platform);
  }

  @Delete()
  @HttpCode(204)
  async unregister(@CurrentUser() user: AuthUser, @Body() body: PushTokenDto): Promise<void> {
    await this.push.unregister(user.id, body.token);
  }
}
