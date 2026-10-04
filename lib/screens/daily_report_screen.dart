import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../models/horse.dart';
import '../models/horse_report.dart';
import '../theme/app_colors.dart';
import '../utils/formatters.dart';
import '../widgets/camera/footage_viewer.dart';
import 'daily_report/report_body.dart';
import 'daily_report/report_header.dart';

/// One day's report for a horse, opened from that day on the reports
/// screen: its vitality, a line on how the horse was, the four figures behind
/// the score and the moments the stall camera kept.
class DailyReportScreen extends StatelessWidget {
  const DailyReportScreen({
    super.key,
    required this.stall,
    required this.report,
    this.clock,
  });

  /// The bay whose horse the report is for. Must be occupied.
  final Stall stall;

  /// The day showing.
  final DailyReport report;

  /// What counts as today. Defaults to [DateTime.now]; tests pass a fixed
  /// one.
  final DateTime Function()? clock;

  void _play(BuildContext context, ReportMoment moment, String frame) {
    HapticFeedback.selectionClick();
    Navigator.of(context).push(
      recordedFootageRoute(
        frame: frame,
        title: moment.title,
        detail: '${moment.time} · ${moment.place}'.toUpperCase(),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final today = DateUtils.dateOnly((clock ?? DateTime.now)());
    final date = report.date;
    final day = DateUtils.isSameDay(date, today)
        ? 'TODAY'
        : shortWeekday(date).toUpperCase();
    return Scaffold(
      backgroundColor: AppColors.surfaceContainerLowest,
      body: SafeArea(
        bottom: false,
        child: Column(
          children: [
            ReportHeader(
              title: '$day, ${date.day} ${shortMonth(date).toUpperCase()}',
              onBack: () => Navigator.of(context).maybePop(),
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
                      stall: stall,
                      horse: stall.horse!,
                      report: report,
                      today: today,
                      onPlay: (moment, frame) => _play(context, moment, frame),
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
