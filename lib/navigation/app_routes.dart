import 'package:flutter/widgets.dart';

import '../models/horse.dart';
import '../models/horse_report.dart';
import '../models/member.dart';

/// The app's pages by name. Screens move between them through
/// [AppNavigation] and never import one another; which widget a name builds
/// is decided in one place, [AppRouter].
abstract final class AppRoutes {
  static const login = '/login';
  static const stable = '/stable';
  static const dashboard = '/dashboard';
  static const reports = '/reports';
  static const dailyReport = '/daily-report';
}

/// What [AppRoutes.stable] opens with.
class StableRouteArgs {
  const StableRouteArgs({required this.member});

  final Member member;
}

/// What [AppRoutes.dashboard] and [AppRoutes.reports] open with: the bay
/// whose horse they are about, which must be occupied.
class StallRouteArgs {
  const StallRouteArgs({
    required this.stall,
    this.member = Member.guest,
    this.clock,
  });

  final Stall stall;
  final Member member;

  /// What counts as now. Null for the phone's clock.
  final DateTime Function()? clock;
}

/// What [AppRoutes.dailyReport] opens with.
class DailyReportRouteArgs {
  const DailyReportRouteArgs({
    required this.stall,
    required this.report,
    this.clock,
  });

  final Stall stall;
  final DailyReport report;

  /// What counts as today. Null for the phone's clock.
  final DateTime Function()? clock;
}

/// The moves between the app's pages, typed, so no screen spells out a route
/// name or builds another screen.
extension AppNavigation on NavigatorState {
  Future<void> openStable(Member member) => pushNamed<void>(
    AppRoutes.stable,
    arguments: StableRouteArgs(member: member),
  );

  Future<void> openDashboard(
    Stall stall, {
    Member member = Member.guest,
    DateTime Function()? clock,
  }) => pushNamed<void>(
    AppRoutes.dashboard,
    arguments: StallRouteArgs(stall: stall, member: member, clock: clock),
  );

  Future<void> openReports(
    Stall stall, {
    Member member = Member.guest,
    DateTime Function()? clock,
  }) => pushNamed<void>(
    AppRoutes.reports,
    arguments: StallRouteArgs(stall: stall, member: member, clock: clock),
  );

  Future<void> openDailyReport(
    Stall stall,
    DailyReport report, {
    DateTime Function()? clock,
  }) => pushNamed<void>(
    AppRoutes.dailyReport,
    arguments: DailyReportRouteArgs(stall: stall, report: report, clock: clock),
  );

  /// A fresh portal with nothing left behind it, so back cannot return to
  /// the stable.
  Future<void> returnToLogin() =>
      pushNamedAndRemoveUntil<void>(AppRoutes.login, (_) => false);
}
