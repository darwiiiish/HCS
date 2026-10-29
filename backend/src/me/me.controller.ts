import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
} from '@nestjs/common';
import { AuthUser } from '../core/auth-user';
import { CurrentUser } from '../core/decorators';
import { ParseDatePipe } from '../core/parse-date.pipe';
import { PrismaService } from '../core/prisma.service';
import { HorseDayDto } from '../days/day-summary';
import { CLIP_SLOTS } from '../days/event-data';
import { present } from '../days/presentation';
import { RecordingsService } from '../recordings/recordings.service';
import { DaysService } from '../days/days.service';
import { HorsesService } from '../horses/horses.service';
import { MediaService } from '../media/media.service';
import { ReportsService } from '../reports/reports.service';
import { DeleteAccountDto, SetLanguageDto } from '../users/user.dto';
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
    private readonly recordings: RecordingsService,
    private readonly prisma: PrismaService,
  ) {}

  @Get()
  me(@CurrentUser() user: AuthUser) {
    return this.users.get(user.id);
  }

  /**
   * The member deletes their own account, as the stores require an app
   * with accounts to offer.
   */
  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteAccount(@CurrentUser() user: AuthUser, @Body() body: DeleteAccountDto) {
    return this.users.removeOwnAccount(user.id, body.password);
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
    const { day } = await this.days.summary(horse, date);
    // Worded here, in the member's language, so the app shows new
    // detections without an update.
    const { language } = await this.users.get(user.id);
    return {
      ...day,
      presentation: present(day, horse.name, language),
      thumbnails: this.thumbnails(day),
    };
  }

  /** Each clip of [day] that has a thumbnail, with a link to it. */
  private thumbnails(day: HorseDayDto): Record<string, string> {
    const clips = [
      ...day.hydration.events.map((e) => e.clip),
      ...day.nutrition.feeds.map((e) => e.clip),
      ...day.care.entries.map((e) => e.clip),
      ...day.activity.sessions.map((e) => e.clip),
      ...day.behaviour.map((e) => e.clip),
      ...day.away.flatMap((e) => [e.clip, e.returnClip]),
    ];
    const links: Record<string, string> = {};
    for (const clip of clips) {
      const link = clip ? this.recordings.thumbnailLink(clip) : null;
      if (clip && link) links[clip] = link;
    }
    return links;
  }

  /** A link to play the stall camera's clip of one of the horse's events. */
  @Get('horses/:id/recordings/:file')
  async recording(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('file') file: string,
  ) {
    const horse = await this.horses.readableBy(id, user);
    const event = await this.prisma.horseEvent.findFirst({
      where: {
        horseId: horse.id,
        OR: CLIP_SLOTS.map((slot) => ({ data: { path: [slot], equals: file } })),
      },
      select: { id: true },
    });
    if (!event) throw new NotFoundException('Recording not found');
    return this.recordings.link(file);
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
