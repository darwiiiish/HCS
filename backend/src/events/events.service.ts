import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Camera, EventKind, EventSource, HorseEvent, Prisma } from '@prisma/client';
import { HeartbeatDto } from '../cameras/camera.dto';
import { AppConfig } from '../core/app-config';
import { ClubClock } from '../core/club-clock';
import { ClipSlot } from '../days/event-data';
import { PrismaService } from '../core/prisma.service';
import { VitalAlerts } from '../push/vital-alerts';
import { RealtimeService } from '../realtime/realtime.service';
import { ReportsService } from '../reports/reports.service';
import {
  AttachClipsDto,
  AttachClipsResult,
  CreateEventDto,
  HorseEventDto,
  IngestBatchDto,
  IngestEventDto,
  IngestResult,
  toEventDto,
} from './event.dto';
import { checkEvent, CheckedEvent } from './event-check';
import { chainPostures, EventRow } from './posture-chain';

/**
 * Records what horses did, from the vision pipelines and from admins, and
 * tells everyone who is looking: the owner's app and the admin website
 * refetch the horse's day, the owner's phone hears of a vital filled to
 * 100%, and a day that is already over has its report rebuilt.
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
    private readonly vitals: VitalAlerts,
  ) {}

  /** A batch of detections from the pipeline watching [camera]. */
  async ingest(camera: Camera, batch: IngestBatchDto): Promise<IngestResult> {
    const skipped: IngestResult['skipped'] = [];
    const rows: EventRow[] = [];
    const stallId = camera.stallId;

    for (const [index, event] of batch.events.entries()) {
      const checked = this.check(event);
      if (!checked.ok) {
        skipped.push({ index, reason: checked.reason });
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

    // A care visit is posted when it begins and again when it is over, with
    // the same externalId: the second moves the end of the stored one.
    // Both may come in one batch (the API was down): the later end wins.
    const visits = new Map<string, EventRow>();
    for (const row of rows) {
      if (row.kind !== EventKind.care || !row.externalId || !row.endedAt) continue;
      const other = visits.get(row.externalId);
      if (!other || new Date(row.endedAt) > new Date(other.endedAt!)) {
        visits.set(row.externalId, row);
      }
    }
    const repeats = rows.filter(
      (row) => row.kind === EventKind.care && row.externalId && visits.get(row.externalId) !== row,
    );
    const extended = await this.extendVisits(stallId, rows.filter((row) => !repeats.includes(row)));
    for (const row of repeats) extended.set(row, false);
    const fresh = rows.filter((row) => !extended.has(row));

    const accepted = await this.prisma.$transaction(async (tx) => {
      await chainPostures(tx, fresh);
      const { count } = await tx.horseEvent.createMany({
        data: fresh,
        skipDuplicates: true,
      });
      return count;
    });
    await this.announce(rows.filter((row) => !extended.has(row) || extended.get(row)));
    const moved = [...extended.values()].filter(Boolean).length;
    return {
      accepted: accepted + moved,
      duplicates: rows.length - accepted - moved,
      skipped,
    };
  }

  /**
   * The care [rows] already stored for this stall, by externalId, each mapped
   * to whether its stored end moved later (true) or stayed (a repeat, false).
   */
  private async extendVisits(stallId: string, rows: EventRow[]): Promise<Map<EventRow, boolean>> {
    const result = new Map<EventRow, boolean>();
    const care = rows.filter((row) => row.kind === EventKind.care && row.externalId && row.endedAt);
    if (!care.length) return result;
    const stored = await this.prisma.horseEvent.findMany({
      where: {
        externalId: { in: care.map((row) => row.externalId!) },
        stallId,
        source: EventSource.vision,
        kind: EventKind.care,
      },
    });
    const byId = new Map(stored.map((event) => [event.externalId!, event]));
    for (const row of care) {
      const event = byId.get(row.externalId!);
      if (!event) continue;
      const end = new Date(row.endedAt!);
      if (event.endedAt && end <= event.endedAt) {
        result.set(row, false);
        continue;
      }
      await this.prisma.horseEvent.update({ where: { id: event.id }, data: { endedAt: end } });
      event.endedAt = end;
      result.set(row, true);
    }
    return result;
  }

  /**
   * Attaches the clips the pipeline watching [camera] has cut to its own
   * detections, found by externalId among the events of the camera's stall.
   */
  async attachClips(camera: Camera, body: AttachClipsDto): Promise<AttachClipsResult> {
    const wanted = new Map<string, Partial<Record<ClipSlot, string>>>();
    for (const c of body.clips) {
      wanted.set(c.externalId, { ...wanted.get(c.externalId), [c.slot ?? 'clip']: c.clip });
    }
    const found = await this.prisma.horseEvent.findMany({
      where: {
        externalId: { in: [...wanted.keys()] },
        stallId: camera.stallId,
        source: EventSource.vision,
      },
    });
    const changed: HorseEvent[] = [];
    for (const event of found) {
      const clips = wanted.get(event.externalId!)!;
      const data = event.data as Prisma.JsonObject;
      if (Object.entries(clips).every(([slot, clip]) => data[slot] === clip)) continue;
      changed.push(
        await this.prisma.horseEvent.update({
          where: { id: event.id },
          data: { data: { ...data, ...clips } },
        }),
      );
    }
    await this.announce(changed);
    const attached = new Set(found.map((e) => e.externalId!));
    return {
      attached: [...attached],
      missing: [...wanted.keys()].filter((id) => !attached.has(id)),
    };
  }

  /**
   * The posture the camera watching [camera]'s stall sees the horse in now,
   * from its heartbeat, recorded when the horse has none yet. The pipeline
   * posts a posture only when it changes, so a horse that came into a stall
   * whose camera already saw it standing (the stall's last horse, say) and
   * stays standing would have no posture at all: no behaviour on its
   * dashboard. Once per stay; the pipeline's changes carry on from it.
   */
  async seePosture(camera: Camera, body: HeartbeatDto): Promise<void> {
    if (!body.posture || body.horse === false) return;
    const now = new Date();
    const stay = await this.prisma.horseStallStay.findFirst({
      where: { stallId: camera.stallId, startedAt: { lte: now }, endedAt: null },
      orderBy: { startedAt: 'desc' },
    });
    if (!stay) return;
    const last = await this.prisma.horseEvent.findFirst({
      where: { horseId: stay.horseId, kind: EventKind.posture },
      orderBy: { startedAt: 'desc' },
    });
    // Seen in this stall already, or still in the posture it came in with.
    if (last && last.startedAt >= stay.startedAt) return;
    if (last && !last.endedAt && (last.data as Prisma.JsonObject)?.posture === body.posture) return;

    const row: EventRow = {
      horseId: stay.horseId,
      stallId: camera.stallId,
      kind: EventKind.posture,
      startedAt: now,
      endedAt: null,
      data: { posture: body.posture },
      confidence: body.confidence ?? null,
      source: EventSource.vision,
      externalId: `seen-${stay.id}`,
    };
    const accepted = await this.prisma.$transaction(async (tx) => {
      await chainPostures(tx, [row]);
      const { count } = await tx.horseEvent.createMany({ data: [row], skipDuplicates: true });
      return count;
    });
    if (accepted) await this.announce([row]);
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

    const row: EventRow = {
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

  /** Whether [event] can be stored, at the configured confidence threshold. */
  private check(
    event: Pick<IngestEventDto, 'kind' | 'startedAt' | 'endedAt' | 'data' | 'confidence'>,
  ): CheckedEvent {
    return checkEvent(event, this.config.ingestMinConfidence);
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
    rows: { horseId: string; kind: EventKind; startedAt: Date; endedAt?: Date | string | null }[],
  ): Promise<void> {
    const datesByHorse = new Map<string, Set<string>>();
    for (const row of rows) {
      const dates = datesByHorse.get(row.horseId) ?? new Set<string>();
      dates.add(this.clock.dayOf(row.startedAt).date);
      // A spell out of the stall across midnight counts on both days.
      if (row.endedAt && (row.kind === EventKind.away || row.kind === EventKind.activity)) {
        dates.add(this.clock.dayOf(new Date(row.endedAt)).date);
      }
      datesByHorse.set(row.horseId, dates);
      this.realtime.ingested(row);
    }
    for (const [horseId, dates] of datesByHorse) {
      const horse = await this.prisma.horse.findUnique({ where: { id: horseId } });
      if (!horse) continue;
      this.realtime.horseDayUpdated(horse.id, horse.ownerId);
      // Today's vitals may have just filled up.
      if (dates.has(this.clock.day().date)) await this.vitals.check(horse);
      for (const date of dates) {
        await this.reports.rebuildIfPast(horse, date).catch((error) =>
          this.logger.error(`rebuilding ${horseId} ${date} failed`, error),
        );
      }
    }
    if (rows.length) this.realtime.adminChanged('events');
  }
}
