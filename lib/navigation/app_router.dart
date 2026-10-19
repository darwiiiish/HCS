import 'package:flutter/material.dart';

import '../data/stable_repository.dart';
import '../screens/daily_report_screen.dart';
import '../screens/horse_dashboard_screen.dart';
import '../screens/horse_reports_screen.dart';
import '../screens/horse_selection_screen.dart';
import '../screens/login_screen.dart';
import '../screens/messages_screen.dart';
import '../screens/session_gate.dart';
import '../services/auth_service.dart';
import 'app_routes.dart';

/// The composition root: the one place that knows which screen each of
/// [AppRoutes] is, and which services they are built with.
class AppRouter {
  const AppRouter({
    required this.repository,
    required this.authService,
    this.stableViewer,
  });

  final StableRepository repository;
  final AuthService authService;

  /// Builds the stable's 3D stage; null for the real one. Widget tests pass
  /// a stand-in, since the real one needs a WebView they do not have.
  final StableViewerBuilder? stableViewer;

  /// The page the app opens on: the stable, if a remembered session is still
  /// good, and the portal otherwise.
  Widget home() => SessionGate(
    authService: authService,
    signedIn: (member) => HorseSelectionScreen(
      member: member,
      repository: repository,
      viewerBuilder: stableViewer,
    ),
    signedOut: login,
  );

  Widget login() => LoginPage(authService: authService);

  /// For [MaterialApp.onGenerateRoute].
  ///
  /// A page opened without what it shows (a browser reload on the web
  /// restores the page's name but not its horse) opens the app afresh.
  Route<void>? onGenerateRoute(RouteSettings settings) {
    final arguments = settings.arguments;
    final WidgetBuilder? builder = switch (settings.name) {
      AppRoutes.login => (_) => login(),
      AppRoutes.stable when arguments is! StableRouteArgs => (_) => home(),
      AppRoutes.dashboard ||
      AppRoutes.reports when arguments is! HorseRouteArgs => (_) => home(),
      AppRoutes.dailyReport when arguments is! DailyReportRouteArgs =>
        (_) => home(),
      AppRoutes.stable => (_) {
        final args = arguments as StableRouteArgs;
        return HorseSelectionScreen(
          member: args.member,
          repository: repository,
          viewerBuilder: stableViewer,
        );
      },
      AppRoutes.dashboard => (_) {
        final args = arguments as HorseRouteArgs;
        return HorseDashboardScreen(
          horse: args.horse,
          member: args.member,
          clock: args.clock,
          repository: repository,
        );
      },
      AppRoutes.reports => (_) {
        final args = arguments as HorseRouteArgs;
        return HorseReportsScreen(
          horse: args.horse,
          member: args.member,
          clock: args.clock,
          repository: repository,
        );
      },
      AppRoutes.dailyReport => (_) {
        final args = arguments as DailyReportRouteArgs;
        return DailyReportScreen(
          horse: args.horse,
          report: args.report,
          clock: args.clock,
        );
      },
      AppRoutes.messages => (_) => MessagesScreen(repository: repository),
      AppRoutes.conversation => (_) {
        final args = settings.arguments! as ConversationRouteArgs;
        return ConversationScreen(id: args.id, repository: repository);
      },
      AppRoutes.newMessage => (_) => NewMessageScreen(repository: repository),
      _ => null,
    };
    if (builder == null) return null;
    return MaterialPageRoute<void>(settings: settings, builder: builder);
  }
}
