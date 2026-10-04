import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../data/demo_stable_repository.dart';
import '../data/stable_repository.dart';
import '../models/horse.dart';
import '../models/horse_report.dart';
import '../models/member.dart';
import '../navigation/app_routes.dart';
import '../theme/app_colors.dart';
import '../widgets/app_nav_bar.dart';
import '../widgets/member_drawer.dart';
import 'reports/report_feed.dart';
import 'reports/reports_header.dart';
import 'reports/week_mean.dart';

/// One horse's reports, opened from the reports tab on its dashboard: the
/// mean wellness over the last week, then every day's report, newest first.
/// Each day opens its daily report.
class HorseReportsScreen extends StatefulWidget {
  const HorseReportsScreen({
    super.key,
    required this.stall,
    this.clock,
    this.member = Member.guest,
    this.repository = const DemoStableRepository(),
  });

  /// The bay whose horse the reports are for. Must be occupied.
  final Stall stall;

  /// Where the horse's folio comes from.
  final StableRepository repository;

  /// What counts as today. Defaults to [DateTime.now]; tests pass a fixed
  /// one.
  final DateTime Function()? clock;

  /// Who is signed in, for the menu behind the hamburger.
  final Member member;

  @override
  State<HorseReportsScreen> createState() => _HorseReportsScreenState();
}

/// How many days the mean at the top covers, today included.
const _meanDays = 7;

class _HorseReportsScreenState extends State<HorseReportsScreen> {
  late final DateTime _today = DateUtils.dateOnly(
    (widget.clock ?? DateTime.now)(),
  );

  /// The folio, newest first.
  late final List<DailyReport> _reports = widget.repository.folioFor(
    widget.stall,
    today: _today,
  );

  Horse get _horse => widget.stall.horse!;

  /// The reports from the last [_meanDays] days, newest first.
  List<DailyReport> get _lastWeek =>
      reportsInLastDays(_reports, today: _today, days: _meanDays);

  /// The reports always stand over their horse's dashboard, which stands
  /// over the stable: the dashboard is one step back and home is all the way.
  void _onTab(AppTab tab) {
    final navigator = Navigator.of(context);
    switch (tab) {
      case AppTab.reports:
        break;
      case AppTab.dashboard:
        navigator.maybePop();
      case AppTab.home:
        // Take the dashboard out from under the reports first, so going home
        // is one page turning back to the stable, with the bar held still
        // over it, rather than two in a row.
        final reports = ModalRoute.of(context)!;
        if (!reports.isFirst) navigator.removeRouteBelow(reports);
        navigator.maybePop();
    }
  }

  void _openReport(DailyReport report) {
    HapticFeedback.selectionClick();
    Navigator.of(context)
        .openDailyReport(widget.stall, report, clock: widget.clock);
  }

  /// Opens the report for a day picked from the calendar.
  Future<void> _pickDate() async {
    HapticFeedback.selectionClick();
    if (_reports.isEmpty) return;
    final days = {for (final r in _reports) DateUtils.dateOnly(r.date)};
    final picked = await showDatePicker(
      context: context,
      firstDate: _reports.last.date,
      lastDate: _reports.first.date,
      initialDate: _reports.first.date,
      currentDate: _today,
      // Only days with a report can be picked.
      selectableDayPredicate: days.contains,
      helpText: 'Open a report',
      confirmText: 'Open',
    );
    if (picked == null || !mounted) return;
    final report = _reports.firstWhere(
      (r) => DateUtils.isSameDay(r.date, picked),
    );
    _openReport(report);
  }

  @override
  Widget build(BuildContext context) {
    final week = _lastWeek;
    return Scaffold(
      backgroundColor: AppColors.surface,
      drawer: MemberDrawer(member: widget.member),
      // Only the hamburger opens the menu, leaving the left edge to the swipe
      // back to the dashboard.
      drawerEnableOpenDragGesture: false,
      bottomNavigationBar: AppNavBar(current: AppTab.reports, onSelect: _onTab),
      body: SafeArea(
        bottom: false,
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 520),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                ReportsHeader(
                  stall: widget.stall,
                  name: _horse.name,
                  onPickDate: _pickDate,
                ),
                Expanded(
                  child: SingleChildScrollView(
                    padding: EdgeInsets.fromLTRB(
                      16,
                      4,
                      16,
                      24 + MediaQuery.of(context).padding.bottom,
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        WeekMean(
                          days: _meanDays,
                          mean: meanWellness(week),
                          values: [for (final r in week.reversed) r.wellness],
                        ),
                        ReportFeed(
                          reports: _reports,
                          today: _today,
                          onOpen: _openReport,
                        ),
                      ],
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
