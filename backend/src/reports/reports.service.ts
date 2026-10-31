import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { EventKind, Horse, HorseEvent } from '@prisma/client';
import { DateTime } from 'luxon';
import { ClubClock } from '../core/club-clock';
import { PrismaService } from '../core/prisma.service';
import { MIN_SPELL_SECONDS } from '../days/day-summary';
import { Clipped } from '../days/event-data';
import { RecordingsService } from '../recordings/recordings.service';
import { DaysService } from '../days/days.service';
import { RealtimeService } from '../realtime/realtime.service';
import { NORMAL_DAYS, normalOf } from './narrative';
import { draftReport } from './report-draft';
import {
  dateColumn,
  DailyReportDto,
  ReportVideo,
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
    private readonly recordings: RecordingsService,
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
    const videos = await this.videos(horse, from, to);
    return reports.map((report) => ({ ...report, videos: videos.get(report.date) ?? [] }));
  }

  /**
   * The clips of the horse's drinks, meals, groom visits and outings from
   * [from] to [to], by club day, earliest first, each with a link anyone can
   * open. Clips no longer kept are left out.
   */
  private async videos(horse: Horse, from: string, to: string): Promise<Map<string, ReportVideo[]>> {
    const events = await this.prisma.horseEvent.findMany({
      where: {
        horseId: horse.id,
        kind: { in: [EventKind.drink, EventKind.feed, EventKind.care, EventKind.away] },
        startedAt: { gte: this.clock.day(from).start, lt: this.clock.day(to).end },
      },
      orderBy: { startedAt: 'asc' },
    });
    const seconds = (e: HorseEvent) =>
      e.endedAt ? Math.round((e.endedAt.getTime() - e.startedAt.getTime()) / 1000) : null;
    const byDay = new Map<string, ReportVideo[]>();
    const add = (day: string, video: Omit<ReportVideo, 'url' | 'thumb'>, file?: string) => {
      const url = file ? this.recordings.shareLink(file) : null;
      if (!url) return;
      const thumb = this.recordings.thumbnailLink(file!);
      byDay.set(day, [...(byDay.get(day) ?? []), { ...video, url, thumb }]);
    };
    for (const e of events) {
      const data = e.data as unknown as Clipped;
      const day = this.clock.dayOf(e.startedAt).date;
      const at = e.startedAt.toISOString();
      switch (e.kind) {
        case EventKind.drink:
        case EventKind.feed:
          // As in the day: shorter than this is not a drink or a meal.
          if ((seconds(e) ?? 0) < MIN_SPELL_SECONDS) break;
          add(day, { kind: e.kind === EventKind.drink ? 'drinking' : 'eating', at, seconds: seconds(e) }, data.clip);
          break;
        case EventKind.care:
          add(day, { kind: 'care', at, seconds: seconds(e) }, data.clip);
          break;
        case EventKind.away:
          add(day, { kind: 'out', at, seconds: seconds(e) }, data.clip);
          if (e.endedAt) {
            add(day, { kind: 'in', at: e.endedAt.toISOString(), seconds: null }, data.returnClip);
          }
          break;
      }
    }
    for (const list of byDay.values()) list.sort((a, b) => a.at.localeCompare(b.at));
    return byDay;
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
      narrative: draft.narrative,
      wellness: draft.wellness,
      litres: draft.litres,
      litresTarget: draft.litresTarget,
      kilograms: draft.kilograms,
      drinkingSeconds: draft.drinkingSeconds,
      drinks: draft.drinks,
      eatingSeconds: draft.eatingSeconds,
      meals: draft.meals,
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
        // The admin's own words are not a stock narrative any more.
        narrative:
          body.title !== undefined || body.mood !== undefined ? null : undefined,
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
    const day = this.clock.day(date);
    const [events, before, cameras, targets] = await Promise.all([
      this.days.eventsOn(horse.id, day),
      // The horse's normal, from the days filed before this one.
      this.prisma.dailyReport.findMany({
        where: { horseId: horse.id, date: { lt: dateColumn(date) } },
        orderBy: { date: 'desc' },
        take: NORMAL_DAYS * 2,
        select: { drinks: true, meals: true, drinkingSeconds: true, eatingSeconds: true },
      }),
      // What the stall's cameras can see: a waterer and a feeder drawn.
      horse.stallId
        ? this.prisma.camera.findMany({ where: { stallId: horse.stallId }, select: { zones: true } })
        : Promise.resolve([]),
      this.days.targetsFor(horse),
    ]);
    const kinds = new Set(
      cameras.flatMap((c) => (c.zones as unknown as { kind: string }[] | null) ?? []).map((z) => z.kind),
    );
    return draftReport(day, events, targets, normalOf(before), {
      water: kinds.has('water'),
      feed: kinds.has('feed'),
    });
  }
}
