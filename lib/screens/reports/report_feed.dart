import 'package:flutter/material.dart';

import '../../models/horse_report.dart';
import '../../services/app_tour.dart';
import '../../widgets/tour_target.dart';
import '../../theme/app_colors.dart';
import '../../l10n/labels.dart';
import '../../utils/formatters.dart';
import 'reports_text.dart';

/// Every day's report, newest first, with the month named at the top of
/// each.
class ReportFeed extends StatelessWidget {
  const ReportFeed({
    super.key,
    required this.reports,
    required this.today,
    required this.onOpen,
  });

  final List<DailyReport> reports;
  final DateTime today;
  final ValueChanged<DailyReport> onOpen;

  @override
  Widget build(BuildContext context) {
    if (reports.isEmpty) {
      return Padding(
        padding: const EdgeInsets.symmetric(vertical: 48),
        child: Text(
          context.l10n.noReports,
          textAlign: TextAlign.center,
          style: ReportsText.serif(16, color: AppColors.onSurfaceVariant),
        ),
      );
    }

    bool sameMonth(DateTime a, DateTime b) =>
        a.year == b.year && a.month == b.month;
    final divider = Divider(
      height: 1,
      thickness: 1,
      color: AppColors.outlineVariant.withValues(alpha: 0.2),
    );

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (final (i, report) in reports.indexed) ...[
          if (i == 0 || !sameMonth(reports[i - 1].date, report.date))
            Padding(
              padding: EdgeInsets.fromLTRB(2, i == 0 ? 20 : 24, 2, 4),
              child: Text(
                monthYear(report.date, context.localeTag).toUpperCase(),
                style: ReportsText.label(10.5, color: AppColors.primary),
              ),
            )
          else
            divider,
          _tourTarget(
            i,
            () => onOpen(report),
            _ReportRow(
              report: report,
              isToday: DateUtils.isSameDay(report.date, today),
              onTap: () => onOpen(report),
            ),
          ),
        ],
      ],
    );
  }
}

/// The newest report, [row] at index 0, marked out for the tour to open
/// with [open] and show how one is laid out.
Widget _tourTarget(int index, VoidCallback open, Widget row) => index == 0
    ? TourTarget(stop: TourStop.feed, onActivate: open, child: row)
    : row;

class _ReportRow extends StatelessWidget {
  const _ReportRow({
    required this.report,
    required this.isToday,
    required this.onTap,
  });

  final DailyReport report;
  final bool isToday;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final locale = context.localeTag;
    final date = report.date;
    final day = isToday ? l.today : weekdayName(date, locale);
    return Semantics(
      button: true,
      excludeSemantics: true,
      label: l.reportRowSemantics(
        '$day ${dayMonth(date, locale)}',
        report.titleIn(l),
        percentLabel(report.wellness),
      ),
      child: InkWell(
        onTap: onTap,
        splashColor: AppColors.primary.withValues(alpha: 0.06),
        highlightColor: AppColors.surfaceContainer.withValues(alpha: 0.4),
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 14),
          child: Row(
            children: [
              SizedBox(
                // Wide enough for TODAY on one line, the same on every row so
                // the dates stand in a column.
                width: 50,
                child: Column(
                  children: [
                    Text(
                      '${date.day}',
                      style: ReportsText.serif(22, height: 1.2),
                    ),
                    // One line always; a longer word shrinks to fit.
                    FittedBox(
                      fit: BoxFit.scaleDown,
                      child: Text(
                        (isToday ? l.today : shortWeekday(date, locale))
                            .toUpperCase(),
                        maxLines: 1,
                        style: ReportsText.label(
                          10,
                          color: isToday
                              ? AppColors.primary
                              : AppColors.onSurfaceVariant,
                          weight: isToday ? FontWeight.w700 : FontWeight.w600,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 16),
              Expanded(
                child: Text(
                  report.titleIn(l),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: ReportsText.serif(16, spacing: 0.4),
                ),
              ),
              const SizedBox(width: 12),
              Text(
                percentLabel(report.wellness),
                style: ReportsText.serif(18, color: AppColors.primary),
              ),
              const SizedBox(width: 10),
              Icon(
                Directionality.of(context) == TextDirection.ltr
                    ? Icons.chevron_right
                    : Icons.chevron_left,
                size: 18,
                color: AppColors.outline,
              ),
            ],
          ),
        ),
      ),
    );
  }
}
