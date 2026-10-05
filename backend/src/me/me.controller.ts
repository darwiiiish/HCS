import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { AuthUser } from '../common/auth-user';
import { CurrentUser } from '../common/decorators';
import { ParseDatePipe } from '../common/parse-date.pipe';
import { DaysService } from '../days/days.service';
import { HorsesService } from '../horses/horses.service';
import { MediaService } from '../media/media.service';
import { ReportsService } from '../reports/reports.service';
import { UsersService } from '../users/users.service';

/**
 * What the mobile app reads: the signed-in member, their horses, and each
 * horse's day and folio. Every read is scoped to the caller's own horses.
 */
@Controller('me')
export class MeController {
  constructor(
    private readonly users: UsersService,
    private readonly horses: HorsesService,
    private readonly days: DaysService,
    private readonly reports: ReportsService,
    private readonly media: MediaService,
  ) {}

  @Get()
  me(@CurrentUser() user: AuthUser) {
    return this.users.get(user.id);
  }

  @Get('horses')
  myHorses(@CurrentUser() user: AuthUser) {
    return this.horses.listOwnedBy(user.id);
  }

  @Get('horses/:id/day')
  async day(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Query('date', ParseDatePipe) date?: string,
  ) {
    const horse = await this.horses.readableBy(id, user);
    return (await this.days.summary(horse, date)).day;
  }

  /**
   * Tickets to watch the horse's stall cameras live through the relay;
   * empty when its stall has none (or it has no stall).
   */
  @Get('horses/:id/cameras')
  async cameras(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const horse = await this.horses.readableBy(id, user);
    return this.media.ticketsForHorse(horse, user);
  }

  @Get('horses/:id/reports')
  async reportsOf(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Query('from', ParseDatePipe) from?: string,
    @Query('to', ParseDatePipe) to?: string,
  ) {
    const horse = await this.horses.readableBy(id, user);
    return this.reports.folio(horse, { from, to });
  }
}
