import 'package:flutter/material.dart';

import '../../config/stall_camera.dart';
import '../../models/horse.dart';
import '../../models/horse_report.dart';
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
    required this.stall,
    required this.horse,
    required this.report,
    required this.today,
    required this.onPlay,
  });

  final Stall stall;
  final Horse horse;
  final DailyReport report;
  final DateTime today;
  final void Function(ReportMoment moment, String frame) onPlay;

  /// `today`, `yesterday`, `on Tuesday`, `on 12 September`.
  String get _when {
    final days = DateTime.utc(today.year, today.month, today.day)
        .difference(
          DateTime.utc(report.date.year, report.date.month, report.date.day),
        )
        .inDays;
    if (days == 0) return 'today';
    if (days == 1) return 'yesterday';
    if (days < 7) return 'on ${kWeekdayNames[report.date.weekday - 1]}';
    return 'on ${report.date.day} ${kMonthNames[report.date.month - 1]}';
  }

  @override
  Widget build(BuildContext context) {
    final isToday = DateUtils.isSameDay(report.date, today);
    final hours = report.activeHours;
    final goalHours = report.activeGoalHours;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _Identity(stall: stall, horse: horse, showStatus: isToday),
        const SizedBox(height: 32),
        Center(child: VitalityRing(score: report.wellness)),
        const SizedBox(height: 20),
        Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 280),
            child: Text(
              '"${horse.name} was ${report.mood} $_when."',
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
        const SizedBox(height: 28),
        Padding(
          padding: const EdgeInsets.symmetric(vertical: 24),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              _Pillar(
                label: 'Hydration',
                value: report.litres.round().toString(),
                unit: 'L',
                note: percentLabel(report.hydration),
                noteColor: report.hydration >= 0.9 ? kGoodTint : null,
              ),
              _Pillar(
                label: 'Nutrition',
                value: report.kilograms.toStringAsFixed(1),
                unit: 'kg',
                note: percentLabel(report.eaten),
                noteColor: report.eaten >= 0.9 ? kGoodTint : null,
              ),
              _Pillar(
                label: 'Movement',
                value: hours.toStringAsFixed(1),
                unit: 'h',
                note: hours >= goalHours
                    ? 'Active'
                    : hours >= goalHours / 2
                    ? 'Steady'
                    : 'Rested',
              ),
              _Pillar(
                label: 'Care',
                value: '${report.careVisits}',
                note: report.careVisits == 1 ? 'Visit' : 'Visits',
              ),
            ],
          ),
        ),
        const SizedBox(height: 24),
        Row(
          crossAxisAlignment: CrossAxisAlignment.baseline,
          textBaseline: TextBaseline.alphabetic,
          children: [
            Expanded(
              child: Text(
                'DAY HIGHLIGHTS',
                style: DailyReportText.label(
                  11,
                  color: AppColors.onSurfaceVariant.withValues(alpha: 0.8),
                  spacing: 2.6,
                ),
              ),
            ),
            Text(
              '${report.moments.length} '
              '${report.moments.length == 1 ? 'MOMENT' : 'MOMENTS'}',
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
          MomentCard(
            moment: moment,
            // Stills of the bay until the cameras are connected; see
            // tool/render_stall_cameras.py.
            frame: i.isEven ? stall.clipFrame : stall.liveFrame,
            onPlay: onPlay,
          ),
        ],
      ],
    );
  }
}

/// The horse's name and breed, and on today's report where it is now.
class _Identity extends StatelessWidget {
  const _Identity({
    required this.stall,
    required this.horse,
    required this.showStatus,
  });

  final Stall stall;
  final Horse horse;

  /// The status is the horse's now, so it only belongs on today's report.
  final bool showStatus;

  @override
  Widget build(BuildContext context) {
    final where = showStatus
        ? '${stall.plate} • ${horse.status.label}'.toUpperCase()
        : stall.plate;
    return Row(
      crossAxisAlignment: CrossAxisAlignment.end,
      children: [
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              FittedBox(
                fit: BoxFit.scaleDown,
                alignment: Alignment.centerLeft,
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
        Padding(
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
              Text(where, style: DailyReportText.mono(10, spacing: 1.8)),
            ],
          ),
        ),
      ],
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
