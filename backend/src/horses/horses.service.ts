import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import { AuthUser } from '../core/auth-user';
import { conflictOnUnique } from '../core/prisma-errors';
import { PrismaService } from '../core/prisma.service';
import { RealtimeService } from '../realtime/realtime.service';
import {
  CreateHorseDto,
  HorseDto,
  horseView,
  HorseWithView,
  toHorseDto,
  UpdateHorseDto,
} from './horse.dto';
import { notesToKeep } from '../vitals/goal-notes';

type Tx = Prisma.TransactionClient;

@Injectable()
export class HorsesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeService,
  ) {}

  /** Every horse, for the admin list; optionally one member's. */
  async list(filter: { ownerId?: string; unassigned?: boolean } = {}): Promise<HorseDto[]> {
    const horses = await this.prisma.horse.findMany({
      where: ownerFilter(filter),
      include: horseView,
      orderBy: { name: 'asc' },
    });
    return horses.map((horse) => toHorseDto(horse));
  }

  /** The member's horses, in the order their stable ring shows them. */
  async listOwnedBy(userId: string): Promise<HorseDto[]> {
    const horses = await this.prisma.horse.findMany({
      where: { ownerId: userId },
      include: horseView,
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
    return horses.map((horse) => toHorseDto(horse));
  }

  async get(id: string): Promise<HorseDto> {
    return toHorseDto(await this.find(id));
  }

  /**
   * The horse [user] may read: their own, or any for an admin. Someone
   * else's horse is reported as missing, not forbidden, so ids cannot be
   * probed.
   */
  async readableBy(id: string, user: AuthUser): Promise<HorseWithView> {
    const horse = await this.find(id);
    if (user.role !== Role.admin && horse.ownerId !== user.id) {
      throw new NotFoundException('Horse not found');
    }
    return horse;
  }

  async create(body: CreateHorseDto): Promise<HorseDto> {
    const horse = await this.prisma.$transaction(async (tx) => {
      if (body.ownerId) await this.assertMember(tx, body.ownerId);
      const created = await tx.horse.create({
        data: {
          name: body.name.trim(),
          breed: body.breed.trim(),
          birthYear: body.birthYear,
          heightHands: body.heightHands,
          discipline: body.discipline.trim(),
          coatLabel: body.coat.trim(),
          coatPreset: body.coatPreset,
          lineage: body.lineage?.trim() ?? '',
          groomName: body.groomName?.trim() ?? '',
          dailyWaterTargetL: body.dailyWaterTargetL,
          dailyFeedKg: body.dailyFeedKg,
          drinkingGoalMin: body.drinkingGoalMinutes ?? null,
          eatingGoalH: body.eatingGoalHours ?? null,
          dailyActiveGoalH: body.dailyActiveGoalH ?? null,
          dailyCareScheduled: body.dailyCareScheduled ?? null,
          goalNotes: body.goalNotes ? notesToKeep(body.goalNotes) : {},
          ownerId: body.ownerId ?? null,
        },
      });
      if (body.stallId) await this.moveToStall(tx, created.id, body.stallId);
      return tx.horse.findUniqueOrThrow({
        where: { id: created.id },
        include: horseView,
      });
    }).catch(stallTaken);

    this.announce([horse.ownerId], !!horse.stallId);
    return toHorseDto(horse);
  }

  /**
   * Edits the horse. Setting ownerId hands it to another member (a horse
   * has one owner, so this takes it away from the last one); setting stallId
   * moves it, and a stall already holding a different horse is refused.
   */
  async update(id: string, body: UpdateHorseDto): Promise<HorseDto> {
    const before = await this.find(id);
    const horse = await this.prisma.$transaction(async (tx) => {
      if (body.ownerId) await this.assertMember(tx, body.ownerId);
      await tx.horse.update({
        where: { id },
        data: {
          name: body.name?.trim(),
          breed: body.breed?.trim(),
          birthYear: body.birthYear,
          heightHands: body.heightHands,
          discipline: body.discipline?.trim(),
          coatLabel: body.coat?.trim(),
          coatPreset: body.coatPreset,
          lineage: body.lineage?.trim(),
          groomName: body.groomName?.trim(),
          dailyWaterTargetL: body.dailyWaterTargetL,
          dailyFeedKg: body.dailyFeedKg,
          // Null goes back to the stable's goal; absent leaves it as it is.
          drinkingGoalMin: body.drinkingGoalMinutes,
          eatingGoalH: body.eatingGoalHours,
          dailyActiveGoalH: body.dailyActiveGoalH,
          dailyCareScheduled: body.dailyCareScheduled,
          goalNotes: body.goalNotes ? notesToKeep(body.goalNotes) : undefined,
          ownerId: body.ownerId,
        },
      });
      if (body.stallId !== undefined && body.stallId !== before.stallId) {
        await this.moveToStall(tx, id, body.stallId);
      }
      return tx.horse.findUniqueOrThrow({ where: { id }, include: horseView });
    }).catch(stallTaken);

    this.announce([before.ownerId, horse.ownerId], before.stallId !== horse.stallId);
    // Its goals may have changed: its day is measured against them.
    this.realtime.horseDayUpdated(horse.id, horse.ownerId);
    return toHorseDto(horse);
  }

  /** Deletes the horse with its events and reports. */
  async remove(id: string): Promise<void> {
    const horse = await this.find(id);
    await this.prisma.horse.delete({ where: { id } });
    this.announce([horse.ownerId], !!horse.stallId);
  }

  /**
   * After a write: the horse lists of [owners] (old and new) changed, the
   * admins' horse list did, and their stall list too if [stallsChanged].
   */
  private announce(owners: (string | null)[], stallsChanged: boolean): void {
    this.realtime.stableChanged(...owners);
    this.realtime.adminChanged('horses');
    if (stallsChanged) this.realtime.adminChanged('stalls');
  }

  private async find(id: string): Promise<HorseWithView> {
    const horse = await this.prisma.horse.findUnique({
      where: { id },
      include: horseView,
    });
    if (!horse) throw new NotFoundException('Horse not found');
    return horse;
  }

  private async assertMember(tx: Tx, userId: string): Promise<void> {
    const owner = await tx.user.findUnique({ where: { id: userId } });
    if (!owner) throw new BadRequestException('Owner not found');
  }

  /**
   * Moves the horse into [stallId] (or out of any stall, for null), closing
   * its current stay and opening the next, so past detections stay credited
   * to the horse that was in the stall at the time.
   */
  private async moveToStall(tx: Tx, horseId: string, stallId: string | null): Promise<void> {
    if (stallId) {
      const stall = await tx.stall.findUnique({
        where: { id: stallId },
        include: { horse: { select: { id: true, name: true } } },
      });
      if (!stall) throw new BadRequestException('Stall not found');
      if (stall.horse && stall.horse.id !== horseId) {
        throw new ConflictException(
          `Stall ${stall.code} already holds ${stall.horse.name}`,
        );
      }
    }

    const now = new Date();
    await tx.horseStallStay.updateMany({
      where: { horseId, endedAt: null },
      data: { endedAt: now },
    });
    await tx.horse.update({ where: { id: horseId }, data: { stallId } });
    if (stallId) {
      await tx.horseStallStay.create({
        data: { horseId, stallId, startedAt: now },
      });
    }
  }
}

/** The admin list's filter: unassigned horses, one member's, or all. */
function ownerFilter(filter: { ownerId?: string; unassigned?: boolean }): Prisma.HorseWhereInput {
  if (filter.unassigned) return { ownerId: null };
  if (filter.ownerId) return { ownerId: filter.ownerId };
  return {};
}

/** Two moves into one stall racing: the unique index decides, this reports it. */
function stallTaken(error: unknown): never {
  conflictOnUnique(error, 'That stall already holds a horse');
}
