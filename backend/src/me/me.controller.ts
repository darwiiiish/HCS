import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
} from '@nestjs/common';
import { AuthUser } from '../core/auth-user';
import { CurrentUser } from '../core/decorators';
import { ParseDatePipe } from '../core/parse-date.pipe';
import { DaysService } from '../days/days.service';
import { HorsesService } from '../horses/horses.service';
import { MediaService } from '../media/media.service';
import { ReportsService } from '../reports/reports.service';
import { SetLanguageDto } from '../users/user.dto';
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

  /** Switches the app to one of the languages an admin allows the member. */
  @Patch('language')
  setLanguage(@CurrentUser() user: AuthUser, @Body() body: SetLanguageDto) {
    return this.users.setLanguage(user.id, body.language);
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
