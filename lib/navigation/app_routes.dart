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
  static const messages = '/messages';
  static const conversation = '/messages/conversation';
  static const newMessage = '/messages/new';
}

/// What [AppRoutes.conversation] opens with.
class ConversationRouteArgs {
  const ConversationRouteArgs({required this.id});

  final String id;
}

/// What [AppRoutes.stable] opens with.
class StableRouteArgs {
  const StableRouteArgs({required this.member});

  final Member member;
}

/// What [AppRoutes.dashboard] and [AppRoutes.reports] open with: the horse
/// they are about.
class HorseRouteArgs {
  const HorseRouteArgs({
    required this.horse,
    this.member = Member.guest,
    this.clock,
  });

  final Horse horse;
  final Member member;

  /// What counts as now. Null for the phone's clock.
  final DateTime Function()? clock;
}

/// What [AppRoutes.dailyReport] opens with.
class DailyReportRouteArgs {
  const DailyReportRouteArgs({
    required this.horse,
    required this.report,
    this.clock,
  });

  final Horse horse;
  final DailyReport report;

  /// What counts as today. Null for the phone's clock.
  final DateTime Function()? clock;
}

/// The moves between the app's pages, typed, so no screen spells out a route
/// name or builds another screen.
extension AppNavigation on NavigatorState {
  /// The stable, for a member who has just signed in, with nothing left
  /// behind it: back from the stable leaves the app, as it does when the
  /// app opens on a remembered session, rather than returning to a portal
  /// the member is already signed in past.
  Future<void> enterStable(Member member) => pushNamedAndRemoveUntil<void>(
    AppRoutes.stable,
    (_) => false,
    arguments: StableRouteArgs(member: member),
  );

  Future<void> openDashboard(
    Horse horse, {
    Member member = Member.guest,
    DateTime Function()? clock,
  }) => pushNamed<void>(
    AppRoutes.dashboard,
    arguments: HorseRouteArgs(horse: horse, member: member, clock: clock),
  );

  Future<void> openReports(
    Horse horse, {
    Member member = Member.guest,
    DateTime Function()? clock,
  }) => pushNamed<void>(
    AppRoutes.reports,
    arguments: HorseRouteArgs(horse: horse, member: member, clock: clock),
  );

  Future<void> openDailyReport(
    Horse horse,
    DailyReport report, {
    DateTime Function()? clock,
  }) => pushNamed<void>(
    AppRoutes.dailyReport,
    arguments: DailyReportRouteArgs(horse: horse, report: report, clock: clock),
  );

  /// The member's conversations with the club office.
  Future<void> openMessages() => pushNamed<void>(AppRoutes.messages);

  Future<void> openConversation(String id) => pushNamed<void>(
    AppRoutes.conversation,
    arguments: ConversationRouteArgs(id: id),
  );

  /// Writing to the club office about something new.
  Future<void> writeNewMessage() => pushNamed<void>(AppRoutes.newMessage);

  /// The conversation just started from the new-message page, in its place,
  /// so back goes to where the member was before writing.
  Future<void> showStartedConversation(String id) =>
      pushReplacementNamed<void, void>(
        AppRoutes.conversation,
        arguments: ConversationRouteArgs(id: id),
      );

  /// A fresh portal with nothing left behind it, so back cannot return to
  /// the stable.
  Future<void> returnToLogin() =>
      pushNamedAndRemoveUntil<void>(AppRoutes.login, (_) => false);
}
