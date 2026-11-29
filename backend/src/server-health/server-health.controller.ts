import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { SkipThrottle, Throttle } from '@nestjs/throttler';
import { Role } from '@prisma/client';
import { CurrentUser, Roles } from '../core/decorators';
import { AuthUser } from '../core/auth-user';
import { RebootControlService } from './reboot-control.service';
import { RebootDto } from './reboot.dto';
import { ServerHealthService } from './server-health.service';

@Roles(Role.admin)
@Controller('admin')
export class ServerHealthController {
  constructor(private readonly health: ServerHealthService, private readonly control: RebootControlService) {}

  /** The machine's vitals, the containers', the database's and this API's. */
  @Get('server-health')
  @SkipThrottle()
  get() {
    return this.health.report();
  }

  @Post('server-health/reboot')
  @HttpCode(202)
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  reboot(@Body() _body: RebootDto, @CurrentUser() admin: AuthUser) {
    return this.control.reboot(admin.id);
  }
}
