import { HorseEvent } from '@prisma/client';
import { ClubDay } from '../core/club-clock';
import { DayTargets, summariseDay } from '../days/day-summary';
import { narrate, pickMoments } from './narrative';
import { DailyReportDto } from './report.dto';

/**
 * The report for [day], from its [events] (as DaysService.eventsOn reads
 * them) and the horse's [targets]: its figures, the narrative they earn,
 * and the day's moments. Pure; not stored, and not provisional, until the
 * caller says so.
 */
export function draftReport(
  day: ClubDay,
  events: HorseEvent[],
  targets: DayTargets,
): DailyReportDto {
  const { totals } = summariseDay(events, targets, day);
  const { narrative, title, mood } = narrate(totals, targets);
  return {
    id: null,
    date: day.date,
    title,
    mood,
    narrative,
    wellness: totals.wellness,
    litres: totals.litres,
    litresTarget: targets.waterLitres,
    kilograms: totals.kilograms,
    drinkingSeconds: totals.drinkingSeconds,
    drinks: totals.drinks,
    eatingSeconds: totals.eatingSeconds,
    meals: totals.meals,
    eaten: totals.eaten,
    activeHours: totals.activeHours,
    activeGoalHours: targets.activeHours,
    careVisits: totals.careVisits,
    careScheduled: targets.careVisits,
    moments: pickMoments(events.filter((e) => e.startedAt >= day.start)),
    videos: [],
    provisional: false,
    edited: false,
  };
}
