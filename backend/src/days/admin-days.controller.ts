import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { Role } from '@prisma/client';
import { AuthUser } from '../core/auth-user';
import { CurrentUser, Roles } from '../core/decorators';
import { ParseDatePipe } from '../core/parse-date.pipe';
import { HorsesService } from '../horses/horses.service';
import { DaysService } from './days.service';

@Roles(Role.admin)
@Controller('admin')
export class AdminDaysController {
  constructor(
    private readonly horses: HorsesService,
    private readonly days: DaysService,
  ) {}

  /** Any horse's day, as its owner's dashboard shows it. */
  @Get('horses/:id/day')
  async day(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() admin: AuthUser,
    @Query('date', ParseDatePipe) date?: string,
  ) {
    const horse = await this.horses.readableBy(id, admin);
    return (await this.days.summary(horse, date)).day;
  }
}
