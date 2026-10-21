import { HorseEvent } from '@prisma/client';
import { ClubDay } from '../core/club-clock';
import { DayTargets, summariseDay } from '../days/day-summary';
import { narrate, Normal, pickMoments } from './narrative';
import { DailyReportDto } from './report.dto';

/**
 * The report for [day], from its [events] (as DaysService.eventsOn reads
 * them), the horse's [targets] and its [normal]: its figures, the narrative
 * they earn, and the day's moments. Pure; not stored, and not provisional,
 * until the caller says so.
 */
export function draftReport(
  day: ClubDay,
  events: HorseEvent[],
  targets: DayTargets,
  normal: Normal | null,
  watched: { water: boolean; feed: boolean },
  now: Date = new Date(),
): DailyReportDto {
  const { totals } = summariseDay(events, targets, day, now);
  // How much of the day has gone: a day still running is judged that far.
  const share = Math.min(
    1,
    Math.max(0.05, (now.getTime() - day.start.getTime()) / (day.end.getTime() - day.start.getTime())),
  );
  const { narrative, title, mood } = narrate(totals, targets, { normal, share, watched });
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
