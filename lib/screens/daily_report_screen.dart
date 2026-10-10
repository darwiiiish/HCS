import 'package:flutter/material.dart';

import '../models/horse.dart';
import '../l10n/labels.dart';
import '../models/horse_report.dart';
import '../theme/app_colors.dart';
import '../utils/formatters.dart';
import 'daily_report/report_body.dart';
import 'daily_report/report_header.dart';
import 'daily_report/report_share.dart';

/// One day's report for a horse, opened from that day on the reports
/// screen: its vitality, a line on how the horse was, the four figures behind
/// the score and the moments the stall camera noted.
class DailyReportScreen extends StatelessWidget {
  const DailyReportScreen({
    super.key,
    required this.horse,
    required this.report,
    this.clock,
  });

  /// The horse the report is for.
  final Horse horse;

  /// The day showing.
  final DailyReport report;

  /// What counts as today. Defaults to [DateTime.now]; tests pass a fixed
  /// one.
  final DateTime Function()? clock;

  @override
  Widget build(BuildContext context) {
    final today = DateUtils.dateOnly((clock ?? DateTime.now)());
    final date = report.date;
    final locale = context.localeTag;
    final day = DateUtils.isSameDay(date, today)
        ? context.l10n.today
        : shortWeekday(date, locale);
    return Scaffold(
      backgroundColor: AppColors.surfaceContainerLowest,
      body: SafeArea(
        bottom: false,
        child: Column(
          children: [
            ReportHeader(
              title: '$day, ${dayShortMonth(date, locale)}'.toUpperCase(),
              onBack: () => Navigator.of(context).maybePop(),
              action: ReportShareButton(horse: horse, report: report),
            ),
            Expanded(
              child: SingleChildScrollView(
                padding: EdgeInsets.fromLTRB(
                  20,
                  20,
                  20,
                  32 + MediaQuery.of(context).padding.bottom,
                ),
                child: Center(
                  child: ConstrainedBox(
                    constraints: const BoxConstraints(maxWidth: 480),
                    child: ReportBody(
                      horse: horse,
                      report: report,
                      today: today,
                    ),
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
