import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { EventKind, EventSource, Prisma, VisionSource } from '@prisma/client';
import { ClubClock } from '../common/club-clock';
import { AppConfig } from '../config/app-config';
import { EventData, parseEventData } from '../days/event-data';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeService } from '../realtime/realtime.service';
import { ReportsService } from '../reports/reports.service';
import {
  CreateEventDto,
  HorseEventDto,
  IngestBatchDto,
  IngestEventDto,
  IngestResult,
  toEventDto,
} from './event.dto';

/** How far ahead of the server's clock a detection may claim to be. */
const CLOCK_SKEW_MS = 5 * 60 * 1000;

type Row = Prisma.HorseEventCreateManyInput & { startedAt: Date };
type Checked =
  | { ok: true; startedAt: Date; endedAt: Date | null; data: EventData }
  | { ok: false; reason: string };

/**
 * Records what horses did, from the vision pipelines and from admins, and
 * tells everyone who is looking: the owner's app and the admin website
 * refetch the horse's day, and a day that is already over has its report
 * rebuilt.
 */
@Injectable()
export class EventsService {
  private readonly logger = new Logger(EventsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfig,
    private readonly clock: ClubClock,
    private readonly reports: ReportsService,
    private readonly realtime: RealtimeService,
  ) {}

  async ingest(source: VisionSource, batch: IngestBatchDto): Promise<IngestResult> {
    const skipped: IngestResult['skipped'] = [];
    const rows: Row[] = [];
    const stallOf = this.stallResolver(source);

    for (const [index, event] of batch.events.entries()) {
      const checked = this.check(event);
      if (!checked.ok) {
        skipped.push({ index, reason: checked.reason });
        continue;
      }
      const stallId = await stallOf(event);
      if (!stallId) {
        skipped.push({ index, reason: 'unknown camera or stall' });
        continue;
      }
      const horseId = await this.horseInStallAt(stallId, checked.startedAt);
      if (!horseId) {
        skipped.push({ index, reason: 'no horse in that stall at that time' });
        continue;
      }
      rows.push({
        horseId,
        stallId,
        kind: event.kind,
        startedAt: checked.startedAt,
        endedAt: checked.endedAt,
        data: checked.data as unknown as Prisma.InputJsonObject,
        confidence: event.confidence,
        source: EventSource.vision,
        externalId: event.externalId,
      });
    }

    const accepted = await this.prisma.$transaction(async (tx) => {
      await chainPostures(tx, rows);
      const { count } = await tx.horseEvent.createMany({
        data: rows,
        skipDuplicates: true,
      });
      return count;
    });
    await this.announce(rows);
    return { accepted, duplicates: rows.length - accepted, skipped };
  }

  /** The horse's events on [date] (club calendar), oldest first. */
  async listForDay(horseId: string, date?: string): Promise<HorseEventDto[]> {
    const day = this.clock.day(date);
    const events = await this.prisma.horseEvent.findMany({
      where: { horseId, startedAt: { gte: day.start, lt: day.end } },
      orderBy: { startedAt: 'asc' },
    });
    return events.map(toEventDto);
  }

  /** An admin records an event by hand, e.g. a care visit the camera missed. */
  async record(horseId: string, body: CreateEventDto): Promise<HorseEventDto> {
    const horse = await this.prisma.horse.findUnique({ where: { id: horseId } });
    if (!horse) throw new NotFoundException('Horse not found');
    const checked = this.check(body);
    if (!checked.ok) throw new BadRequestException(checked.reason);

    const row: Row = {
      horseId,
      stallId: horse.stallId,
      kind: body.kind,
      startedAt: checked.startedAt,
      endedAt: checked.endedAt,
      data: checked.data as unknown as Prisma.InputJsonObject,
      source: EventSource.admin,
    };
    const created = await this.prisma.$transaction(async (tx) => {
      await chainPostures(tx, [row]);
      return tx.horseEvent.create({ data: row });
    });
    await this.announce([row]);
    return toEventDto(created);
  }

  async remove(id: string): Promise<void> {
    const event = await this.prisma.horseEvent.findUnique({ where: { id } });
    if (!event) throw new NotFoundException('Event not found');
    await this.prisma.horseEvent.delete({ where: { id } });
    await this.announce([event]);
  }

  /** Whether [event] can be stored, with its parsed timing and data. */
  private check(
    event: Pick<IngestEventDto, 'kind' | 'startedAt' | 'endedAt' | 'data' | 'confidence'>,
  ): Checked {
    const fail = (reason: string): Checked => ({ ok: false, reason });
    if (
      event.confidence !== undefined &&
      event.confidence < this.config.ingestMinConfidence
    ) {
      return fail('confidence below threshold');
    }
    const startedAt = new Date(event.startedAt);
    const endedAt = event.endedAt ? new Date(event.endedAt) : null;
    if (startedAt.getTime() > Date.now() + CLOCK_SKEW_MS) {
      return fail('startedAt is in the future');
    }
    if (endedAt && endedAt < startedAt) return fail('endedAt is before startedAt');
    if (!endedAt && event.kind !== EventKind.posture) {
      return fail(`${event.kind} needs endedAt`);
    }
    const parsed = parseEventData(event.kind, event.data);
    if ('error' in parsed) return fail(parsed.error);
    return { ok: true, startedAt, endedAt, data: parsed.data };
  }

  /** Finds a detection's stall, caching lookups for the batch. */
  private stallResolver(source: VisionSource) {
    const byCamera = new Map<string, string | null>();
    const byCode = new Map<string, string | null>();
    return async (event: IngestEventDto): Promise<string | null> => {
      const cameraId = event.cameraId ?? source.cameraId;
      if (cameraId) {
        if (!byCamera.has(cameraId)) {
          const camera = await this.prisma.camera.findUnique({
            where: { id: cameraId },
          });
          byCamera.set(cameraId, camera?.stallId ?? null);
        }
        return byCamera.get(cameraId)!;
      }
      if (event.stallCode) {
        if (!byCode.has(event.stallCode)) {
          const stall = await this.prisma.stall.findUnique({
            where: { code: event.stallCode },
          });
          byCode.set(event.stallCode, stall?.id ?? null);
        }
        return byCode.get(event.stallCode)!;
      }
      return null;
    };
  }

  /** The horse that was standing in [stallId] at [at]. */
  private async horseInStallAt(stallId: string, at: Date): Promise<string | null> {
    const stay = await this.prisma.horseStallStay.findFirst({
      where: {
        stallId,
        startedAt: { lte: at },
        OR: [{ endedAt: null }, { endedAt: { gt: at } }],
      },
      orderBy: { startedAt: 'desc' },
    });
    return stay?.horseId ?? null;
  }

  /** Tells apps and admins, and rebuilds reports for finished days. */
  private async announce(
    rows: { horseId: string; kind: EventKind; startedAt: Date }[],
  ): Promise<void> {
    const datesByHorse = new Map<string, Set<string>>();
    for (const row of rows) {
      const dates = datesByHorse.get(row.horseId) ?? new Set<string>();
      dates.add(this.clock.dayOf(row.startedAt).date);
      datesByHorse.set(row.horseId, dates);
      this.realtime.ingested(row);
    }
    for (const [horseId, dates] of datesByHorse) {
      const horse = await this.prisma.horse.findUnique({ where: { id: horseId } });
      if (!horse) continue;
      this.realtime.horseDayUpdated(horse.id, horse.ownerId);
      for (const date of dates) {
        await this.reports.rebuildIfPast(horse, date).catch((error) =>
          this.logger.error(`rebuilding ${horseId} ${date} failed`, error),
        );
      }
    }
    if (rows.length) this.realtime.adminChanged('events');
  }
}

/**
 * A posture lasts until the horse's next one, so an open posture (no
 * endedAt) is closed by whichever posture follows it — whether that one is
 * already stored or arrives in the same batch, and whichever arrives first.
 */
async function chainPostures(
  tx: Prisma.TransactionClient,
  rows: Row[],
): Promise<void> {
  const postures = rows
    .filter((row) => row.kind === EventKind.posture)
    .sort((a, b) => a.startedAt.getTime() - b.startedAt.getTime());

  for (const [i, row] of postures.entries()) {
    if (row.externalId) {
      const seen = await tx.horseEvent.findUnique({
        where: { externalId: row.externalId },
      });
      if (seen) continue;
    }

    // Close the stored posture this one follows.
    await tx.horseEvent.updateMany({
      where: {
        horseId: row.horseId,
        kind: EventKind.posture,
        endedAt: null,
        startedAt: { lt: row.startedAt },
      },
      data: { endedAt: row.startedAt },
    });
    if (row.endedAt) continue;

    // And end this one where the next posture begins, if one is known.
    const nextInBatch = postures
      .slice(i + 1)
      .find((later) => later.horseId === row.horseId);
    const nextStored = await tx.horseEvent.findFirst({
      where: {
        horseId: row.horseId,
        kind: EventKind.posture,
        startedAt: { gt: row.startedAt },
      },
      orderBy: { startedAt: 'asc' },
    });
    const next = [nextInBatch?.startedAt, nextStored?.startedAt]
      .filter((at): at is Date => !!at)
      .sort((a, b) => a.getTime() - b.getTime())[0];
    if (next) row.endedAt = next;
  }
}
