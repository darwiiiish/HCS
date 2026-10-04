import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Horse } from '@prisma/client';
import { DateTime } from 'luxon';
import { ClubClock } from '../common/club-clock';
import { DaysService } from '../days/days.service';
import { DayTargets, summariseDay } from '../days/day-summary';
import { targetsOf } from '../horses/horse.dto';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeService } from '../realtime/realtime.service';
import { narrate, pickMoments } from './narrative';
import {
  dateColumn,
  DailyReportDto,
  toReportDto,
  UpdateReportDto,
} from './report.dto';

/** How far back the folio reaches when the app does not say. */
const DEFAULT_FOLIO_DAYS = 60;

@Injectable()
export class ReportsService {
  private readonly logger = new Logger(ReportsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly days: DaysService,
    private readonly clock: ClubClock,
    private readonly realtime: RealtimeService,
  ) {}

  /**
   * The horse's folio, newest first, from [from] to [to] (YYYY-MM-DD,
   * inclusive). When the range includes today, today's report is built live
   * and leads the list, so the folio agrees with the dashboard.
   */
  async folio(horse: Horse, range: { from?: string; to?: string } = {}): Promise<DailyReportDto[]> {
    const today = this.clock.day();
    const to = range.to ?? today.date;
    const from =
      range.from ??
      DateTime.fromISO(to).minus({ days: DEFAULT_FOLIO_DAYS - 1 }).toISODate()!;

    const stored = await this.prisma.dailyReport.findMany({
      where: {
        horseId: horse.id,
        date: { gte: dateColumn(from), lte: dateColumn(to) },
      },
      orderBy: { date: 'desc' },
    });
    const reports = stored
      .map(toReportDto)
      .filter((report) => report.date !== today.date);

    if (from <= today.date && today.date <= to) {
      reports.unshift(await this.live(horse, today.date));
    }
    return reports;
  }

  /**
   * Builds and stores the horse's report for [date]. A report an admin has
   * edited is left alone unless [force] says to rebuild it.
   */
  async build(horse: Horse, date: string, force = false): Promise<DailyReportDto | null> {
    const key = { horseId_date: { horseId: horse.id, date: dateColumn(date) } };
    if (!force) {
      const existing = await this.prisma.dailyReport.findUnique({ where: key });
      if (existing?.editedById) return null;
    }

    const draft = await this.draft(horse, date);
    const data = {
      title: draft.title,
      mood: draft.mood,
      wellness: draft.wellness,
      litres: draft.litres,
      litresTarget: draft.litresTarget,
      kilograms: draft.kilograms,
      eaten: draft.eaten,
      activeHours: draft.activeHours,
      activeGoalHours: draft.activeGoalHours,
      careVisits: draft.careVisits,
      careScheduled: draft.careScheduled,
      moments: draft.moments as object[],
      editedById: null,
    };
    const report = await this.prisma.dailyReport.upsert({
      where: key,
      create: { horseId: horse.id, date: dateColumn(date), ...data },
      update: data,
    });
    this.realtime.reportUpdated(horse.id, horse.ownerId, date);
    return toReportDto(report);
  }

  /** Builds yesterday's report for every horse: the nightly job. */
  async buildYesterday(): Promise<number> {
    const { date } = this.clock.yesterday();
    const horses = await this.prisma.horse.findMany();
    let built = 0;
    for (const horse of horses) {
      try {
        if (await this.build(horse, date)) built++;
      } catch (error) {
        this.logger.error(`report ${horse.id} ${date} failed`, error as Error);
      }
    }
    return built;
  }

  /** Rebuilds the report for [date] if that day is over (late detections). */
  async rebuildIfPast(horse: Horse, date: string): Promise<void> {
    if (date >= this.clock.day().date) return;
    await this.build(horse, date);
  }

  async regenerate(horseId: string, date: string): Promise<DailyReportDto> {
    const horse = await this.prisma.horse.findUnique({ where: { id: horseId } });
    if (!horse) throw new NotFoundException('Horse not found');
    if (date >= this.clock.day().date) {
      throw new NotFoundException('Only finished days have stored reports');
    }
    return (await this.build(horse, date, true))!;
  }

  /** An admin rewrites a report's words; the figures stay the measured ones. */
  async edit(id: string, body: UpdateReportDto, adminId: string): Promise<DailyReportDto> {
    const existing = await this.prisma.dailyReport.findUnique({
      where: { id },
      include: { horse: true },
    });
    if (!existing) throw new NotFoundException('Report not found');
    const report = await this.prisma.dailyReport.update({
      where: { id },
      data: {
        title: body.title?.trim(),
        mood: body.mood?.trim(),
        moments: body.moments ? (body.moments as object[]) : undefined,
        editedById: adminId,
      },
    });
    const dto = toReportDto(report);
    this.realtime.reportUpdated(existing.horseId, existing.horse.ownerId, dto.date);
    return dto;
  }

  private async live(horse: Horse, date: string): Promise<DailyReportDto> {
    return { ...(await this.draft(horse, date)), provisional: true };
  }

  private async draft(horse: Horse, date: string): Promise<DailyReportDto> {
    const targets: DayTargets = targetsOf(horse);
    const day = this.clock.day(date);
    const events = await this.days.eventsOn(horse.id, day);
    const { totals } = summariseDay(events, targets, day);
    const { title, mood } = narrate(totals, targets);
    return {
      id: null,
      date,
      title,
      mood,
      wellness: totals.wellness,
      litres: totals.litres,
      litresTarget: targets.waterLitres,
      kilograms: totals.kilograms,
      eaten: totals.eaten,
      activeHours: totals.activeHours,
      activeGoalHours: targets.activeHours,
      careVisits: totals.careVisits,
      careScheduled: targets.careVisits,
      moments: pickMoments(events.filter((e) => e.startedAt >= day.start)),
      provisional: false,
      edited: false,
    };
  }
}
