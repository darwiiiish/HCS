import 'package:flutter/material.dart';

import '../../models/horse_report.dart';
import '../../theme/app_colors.dart';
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
          'No reports yet',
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
                '${kMonthNames[report.date.month - 1]} ${report.date.year}'
                    .toUpperCase(),
                style: ReportsText.label(10.5, color: AppColors.primary),
              ),
            )
          else
            divider,
          _ReportRow(
            report: report,
            isToday: DateUtils.isSameDay(report.date, today),
            onTap: () => onOpen(report),
          ),
        ],
      ],
    );
  }
}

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
    final date = report.date;
    final weekday = kWeekdayNames[date.weekday - 1];
    return Semantics(
      button: true,
      excludeSemantics: true,
      label:
          '${isToday ? 'Today' : weekday} ${date.day} ${kMonthNames[date.month - 1]}: '
          '${report.title}, ${percentLabel(report.wellness)}. Open report',
      child: InkWell(
        onTap: onTap,
        splashColor: AppColors.primary.withValues(alpha: 0.06),
        highlightColor: AppColors.surfaceContainer.withValues(alpha: 0.4),
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 14),
          child: Row(
            children: [
              SizedBox(
                width: 40,
                child: Column(
                  children: [
                    Text(
                      '${date.day}',
                      style: ReportsText.serif(22, height: 1.2),
                    ),
                    Text(
                      isToday ? 'TODAY' : shortWeekday(date).toUpperCase(),
                      style: ReportsText.label(
                        10,
                        color: isToday
                            ? AppColors.primary
                            : AppColors.onSurfaceVariant,
                        weight: isToday ? FontWeight.w700 : FontWeight.w600,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 16),
              Expanded(
                child: Text(
                  report.title,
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
              const Icon(
                Icons.chevron_right,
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
