import { BadRequestException, Injectable } from '@nestjs/common';
import { Vital } from '@prisma/client';
import { num } from '../core/number';
import { PrismaService } from '../core/prisma.service';
import { DEFAULT_GOALS, StableGoals } from '../days/day-summary';
import { RealtimeService } from '../realtime/realtime.service';
import { GOAL_UNITS, UpdateVitalDto, VitalView } from './vital.dto';

/** The order the app and the admin website list the vitals in. */
const ORDER: Vital[] = [Vital.hydration, Vital.nutrition, Vital.activity, Vital.care];

/**
 * The four vitals as the stable sets them: each one's goal, which a horse
 * may override (Horse.drinkingGoalMin and the others), and the research and
 * guidance it rests on, which the app lists under it. A change reaches every
 * open app at once (RealtimeService.vitalsChanged): the dashboards measure
 * against the new goals, and the sources read anew.
 */
@Injectable()
export class VitalsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeService,
  ) {}

  /** The stable's goals, the standards for any not set. */
  async goals(): Promise<StableGoals> {
    const rows = await this.prisma.vitalSetting.findMany();
    const of = (vital: Vital, otherwise: number) => {
      const row = rows.find((r) => r.vital === vital);
      return row ? num(row.target) : otherwise;
    };
    return {
      drinkingMinutes: of(Vital.hydration, DEFAULT_GOALS.drinkingMinutes),
      eatingHours: of(Vital.nutrition, DEFAULT_GOALS.eatingHours),
      activeHours: of(Vital.activity, DEFAULT_GOALS.activeHours),
      careVisits: of(Vital.care, DEFAULT_GOALS.careVisits),
    };
  }

  /** All four, with their sources, in the order shown. */
  async list(): Promise<VitalView[]> {
    const [settings, sources] = await Promise.all([
      this.prisma.vitalSetting.findMany(),
      this.prisma.vitalSource.findMany({ orderBy: [{ vital: 'asc' }, { position: 'asc' }] }),
    ]);
    const goals = await this.goals();
    const fallback: Record<Vital, number> = {
      hydration: goals.drinkingMinutes,
      nutrition: goals.eatingHours,
      activity: goals.activeHours,
      care: goals.careVisits,
    };
    return ORDER.map((vital) => {
      const setting = settings.find((s) => s.vital === vital);
      return {
        vital,
        target: setting ? num(setting.target) : fallback[vital],
        ...GOAL_UNITS[vital],
        why: { en: setting?.whyEn ?? '', ar: setting?.whyAr ?? '', he: setting?.whyHe ?? '' },
        sources: sources
          .filter((s) => s.vital === vital)
          .map((s) => ({
            name: s.name,
            url: s.url,
            summary: { en: s.summaryEn, ar: s.summaryAr, he: s.summaryHe },
          })),
        updatedAt: setting?.updatedAt ?? new Date(0),
      };
    });
  }

  /**
   * Sets [vital]'s goal for the whole stable, and what its "why" sheet says,
   * and replaces its sources with [body]'s, in that order, at once.
   */
  async update(vital: Vital, body: UpdateVitalDto): Promise<VitalView[]> {
    const { min, max, unit } = GOAL_UNITS[vital];
    if (body.target < min || body.target > max) {
      throw new BadRequestException(`The ${vital} goal must be ${min} to ${max} ${unit}`);
    }
    // Arabic and Hebrew mean nothing without the English they stand beside.
    const why = body.whyEn
      ? { whyEn: body.whyEn, whyAr: body.whyAr ?? '', whyHe: body.whyHe ?? '' }
      : { whyEn: '', whyAr: '', whyHe: '' };
    await this.prisma.$transaction([
      this.prisma.vitalSetting.upsert({
        where: { vital },
        create: { vital, target: body.target, ...why },
        update: { target: body.target, ...why },
      }),
      this.prisma.vitalSource.deleteMany({ where: { vital } }),
      this.prisma.vitalSource.createMany({
        data: body.sources.map((s, position) => ({
          vital,
          position,
          name: s.name,
          url: s.url,
          summaryEn: s.summaryEn,
          summaryAr: s.summaryAr ?? '',
          summaryHe: s.summaryHe ?? '',
        })),
      }),
    ]);
    this.realtime.vitalsChanged();
    return this.list();
  }
}
