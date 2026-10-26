import 'package:flutter/material.dart';

import '../../models/horse.dart';
import '../../models/horse_report.dart';
import '../../services/app_tour.dart';
import '../../widgets/tour_target.dart';
import '../../l10n/labels.dart';
import '../../theme/app_colors.dart';
import '../../theme/app_fonts.dart';
import '../../utils/formatters.dart';
import 'daily_report_text.dart';
import 'video_row.dart';
import 'vitality_ring.dart';

class ReportBody extends StatelessWidget {
  const ReportBody({
    super.key,
    required this.horse,
    required this.report,
    required this.today,
  });

  final Horse horse;
  final DailyReport report;
  final DateTime today;

  /// `today`, `yesterday`, `on Tuesday`, `on 12 September`.
  String _when(AppLocalizations l, String locale) {
    final days = DateTime.utc(today.year, today.month, today.day)
        .difference(
          DateTime.utc(report.date.year, report.date.month, report.date.day),
        )
        .inDays;
    if (days == 0) return l.whenToday;
    if (days == 1) return l.whenYesterday;
    if (days < 7) return l.whenOn(weekdayName(report.date, locale));
    return l.whenOn(dayMonth(report.date, locale));
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final hours = report.activeHours;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _Identity(horse: horse),
        const SizedBox(height: 32),
        TourTarget(
          stop: TourStop.reportVitality,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Center(child: VitalityRing(score: report.wellness)),
              const SizedBox(height: 20),
              Center(
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 280),
                  child: Text(
                    l.reportSentence(
                      horse.name,
                      report.moodIn(l),
                      _when(l, context.localeTag),
                    ),
                    textAlign: TextAlign.center,
                    style: DailyReportText.serif(
                      16,
                      color: AppColors.onSurface.withValues(alpha: 0.8),
                      height: 1.6,
                      style: FontStyle.italic,
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 28),
        TourTarget(
          stop: TourStop.reportPillars,
          child: Padding(
            padding: const EdgeInsets.symmetric(vertical: 24),
            // Each figure in a tile of its own, so the four read apart; the
            // tiles share the tallest one's height.
            child: IntrinsicHeight(
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                spacing: 8,
                children: [
                  // Water and feed as the dashboard has them: time spent, and
                  // how many times.
                  _Pillar(
                    label: l.pillarHydration,
                    value: spanLabel(l, report.drinkingSeconds),
                    note: l.drinksCount(report.drinks),
                  ),
                  _Pillar(
                    label: l.pillarNutrition,
                    value: spanLabel(l, report.eatingSeconds),
                    note: l.mealsCount(report.meals),
                  ),
                  _Pillar(
                    label: l.pillarMovement,
                    value: hours.toStringAsFixed(1),
                    unit: l.unitHours,
                    note: report.movementIn(l),
                  ),
                  _Pillar(
                    label: l.pillarCare,
                    value: '${report.careVisits}',
                    note: l.careVisits(report.careVisits),
                  ),
                ],
              ),
            ),
          ),
        ),
        const SizedBox(height: 24),
        Row(
          crossAxisAlignment: CrossAxisAlignment.baseline,
          textBaseline: TextBaseline.alphabetic,
          children: [
            Expanded(
              child: Text(
                l.reportVideos,
                style: DailyReportText.label(
                  11,
                  color: AppColors.onSurfaceVariant.withValues(alpha: 0.8),
                  spacing: 2.6,
                ),
              ),
            ),
            Text(
              l.videosCount(report.videos.length),
              style: DailyReportText.mono(
                10,
                color: AppColors.onSurfaceVariant.withValues(alpha: 0.6),
              ),
            ),
          ],
        ),
        const SizedBox(height: 16),
        if (report.videos.isEmpty)
          Text(
            l.videosNone,
            style: DailyReportText.mono(
              11,
              color: AppColors.onSurfaceVariant.withValues(alpha: 0.7),
            ),
          ),
        // Filed by what they show, a group a card that opens on its videos.
        for (final (i, (title, videos)) in groupVideos(
          l,
          report.videos,
        ).indexed) ...[
          if (i > 0) const SizedBox(height: 10),
          _firstVideo(
            i,
            VideoGroup(
              title: title,
              icon: videoGroupIcon({videos.first.kind}),
              videos: videos,
            ),
          ),
        ],
      ],
    );
  }
}

/// The day's first group of videos, [card] at index 0, marked out for the
/// tour.
Widget _firstVideo(int index, Widget card) =>
    index == 0 ? TourTarget(stop: TourStop.reportMoments, child: card) : card;

/// The horse's name and breed, and its stall.
class _Identity extends StatelessWidget {
  const _Identity({required this.horse});

  final Horse horse;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final where = horse.plate(l);
    // The stall takes the room it needs, up to a little over half the row;
    // the name has the rest. A long one (in Arabic, say) is cut short
    // rather than pushing off the screen.
    return LayoutBuilder(
      builder: (context, constraints) => Row(
        crossAxisAlignment: CrossAxisAlignment.end,
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                FittedBox(
                  fit: BoxFit.scaleDown,
                  alignment: AlignmentDirectional.centerStart,
                  child: Text(
                    horse.name.toUpperCase(),
                    maxLines: 1,
                    style: DailyReportText.serif(30, spacing: 1.2),
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  horse.breed.toUpperCase(),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: DailyReportText.label(
                    11,
                    color: AppColors.onSurfaceVariant,
                    weight: FontWeight.w500,
                    spacing: 1.3,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(width: 12),
          ConstrainedBox(
            constraints: BoxConstraints(maxWidth: constraints.maxWidth * 0.55),
            child: Padding(
              padding: const EdgeInsets.only(bottom: 20),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Container(
                    width: 6,
                    height: 6,
                    decoration: BoxDecoration(
                      color: AppColors.onSurfaceVariant.withValues(alpha: 0.4),
                      shape: BoxShape.circle,
                    ),
                  ),
                  const SizedBox(width: 8),
                  Flexible(
                    child: Text(
                      where,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: DailyReportText.mono(10, spacing: 1.8),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// One of the four figures under the score.
class _Pillar extends StatelessWidget {
  const _Pillar({
    required this.label,
    required this.value,
    this.unit,
    required this.note,
  });

  final String label;
  final String value;
  final String? unit;
  final String note;

  @override
  Widget build(BuildContext context) {
    return Expanded(
      child: Container(
        padding: const EdgeInsets.fromLTRB(6, 12, 6, 12),
        decoration: BoxDecoration(
          color: AppColors.surfaceContainer.withValues(alpha: 0.5),
          borderRadius: BorderRadius.circular(12),
          border: Border.all(
            color: AppColors.surfaceContainerHigh.withValues(alpha: 0.9),
          ),
        ),
        child: Column(
          children: [
            FittedBox(
              fit: BoxFit.scaleDown,
              child: Text(
                label.toUpperCase(),
                maxLines: 1,
                style: DailyReportText.label(10, weight: FontWeight.w500),
              ),
            ),
            const SizedBox(height: 6),
            FittedBox(
              fit: BoxFit.scaleDown,
              child: Text.rich(
                TextSpan(
                  text: value,
                  style: DailyReportText.serif(24),
                  children: [
                    if (unit != null)
                      TextSpan(
                        text: ' $unit',
                        style: TextStyle(
                          fontFamily: AppFonts.sans,
                          fontSize: 12,
                          color: AppColors.onSurfaceVariant.withValues(
                            alpha: 0.6,
                          ),
                        ),
                      ),
                  ],
                ),
                maxLines: 1,
              ),
            ),
            const SizedBox(height: 4),
            FittedBox(
              fit: BoxFit.scaleDown,
              child: Text(
                note,
                maxLines: 1,
                style: DailyReportText.mono(
                  10,
                  color: AppColors.primary.withValues(alpha: 0.8),
                  spacing: 0.4,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
