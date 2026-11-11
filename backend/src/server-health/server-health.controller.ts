import { Controller, Get } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { Role } from '@prisma/client';
import { Roles } from '../core/decorators';
import { ServerHealthService } from './server-health.service';

@Roles(Role.admin)
@SkipThrottle()
@Controller('admin')
export class ServerHealthController {
  constructor(private readonly health: ServerHealthService) {}

  /** The machine's vitals, the containers', the database's and this API's. */
  @Get('server-health')
  get() {
    return this.health.report();
  }
}
