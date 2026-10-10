import 'package:flutter/material.dart';

import '../../config/stall_camera.dart';
import '../../models/horse.dart';
import '../../models/horse_report.dart';
import '../../services/app_tour.dart';
import '../../l10n/labels.dart';
import '../../theme/app_colors.dart';
import '../../theme/app_fonts.dart';
import '../../theme/horse_status_tint.dart';
import '../../utils/formatters.dart';
import 'daily_report_text.dart';
import 'moment_card.dart';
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
    final isToday = DateUtils.isSameDay(report.date, today);
    final hours = report.activeHours;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _Identity(horse: horse, showStatus: isToday),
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
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                _Pillar(
                  label: l.pillarHydration,
                  value: report.litres.round().toString(),
                  unit: l.unitLitres,
                  note: percentLabel(report.hydration),
                  noteColor: report.hydration >= 0.9 ? goodTint : null,
                ),
                _Pillar(
                  label: l.pillarNutrition,
                  value: report.kilograms.toStringAsFixed(1),
                  unit: l.unitKilograms,
                  note: percentLabel(report.eaten),
                  noteColor: report.eaten >= 0.9 ? goodTint : null,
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
        const SizedBox(height: 24),
        Row(
          crossAxisAlignment: CrossAxisAlignment.baseline,
          textBaseline: TextBaseline.alphabetic,
          children: [
            Expanded(
              child: Text(
                l.dayHighlights,
                style: DailyReportText.label(
                  11,
                  color: AppColors.onSurfaceVariant.withValues(alpha: 0.8),
                  spacing: 2.6,
                ),
              ),
            ),
            Text(
              l.momentsCount(report.moments.length),
              style: DailyReportText.mono(
                10,
                color: AppColors.onSurfaceVariant.withValues(alpha: 0.6),
              ),
            ),
          ],
        ),
        const SizedBox(height: 16),
        for (final (i, moment) in report.moments.indexed) ...[
          if (i > 0) const SizedBox(height: 16),
          _firstMoment(
            i,
            MomentCard(
              moment: moment,
              // Stills of the bay until the cameras are connected; see
              // tool/render_stall_cameras.py.
              frame: i.isEven ? horse.clipFrame : horse.liveFrame,
            ),
          ),
        ],
      ],
    );
  }
}

/// The day's first highlight, [card] at index 0, marked out for the tour.
Widget _firstMoment(int index, Widget card) =>
    index == 0 ? TourTarget(stop: TourStop.reportMoments, child: card) : card;

/// The horse's name and breed, and on today's report where it is now.
class _Identity extends StatelessWidget {
  const _Identity({required this.horse, required this.showStatus});

  final Horse horse;

  /// The status is the horse's now, so it only belongs on today's report.
  final bool showStatus;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final where = showStatus
        ? '${horse.plate(l)} • ${horse.status.label(l)}'.toUpperCase()
        : horse.plate(l);
    // The status takes the room it needs, up to a little over half the row;
    // the name has the rest. A long status (in Arabic, say) is cut short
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
                      color: showStatus
                          ? horse.status.tint
                          : AppColors.onSurfaceVariant.withValues(alpha: 0.4),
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
    this.noteColor,
  });

  final String label;
  final String value;
  final String? unit;
  final String note;

  /// Defaults to the gold of a figure with no mark to meet.
  final Color? noteColor;

  @override
  Widget build(BuildContext context) {
    return Expanded(
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 2),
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
            Text(
              note,
              maxLines: 1,
              style: DailyReportText.mono(
                10,
                color: noteColor ?? AppColors.primary.withValues(alpha: 0.8),
                spacing: 0.4,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
