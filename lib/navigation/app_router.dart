import 'package:flutter/material.dart';

import '../data/demo_stable_repository.dart';
import '../data/stable_repository.dart';
import '../screens/daily_report_screen.dart';
import '../screens/horse_dashboard_screen.dart';
import '../screens/horse_reports_screen.dart';
import '../screens/horse_selection_screen.dart';
import '../screens/login_screen.dart';
import '../services/auth_service.dart';
import 'app_routes.dart';

/// The composition root: the one place that knows which screen each of
/// [AppRoutes] is, and which services they are built with.
class AppRouter {
  const AppRouter({
    this.repository = const DemoStableRepository(),
    this.authService = const DemoAuthService(),
  });

  final StableRepository repository;
  final AuthService authService;

  /// The page the app opens on.
  Widget home() => LoginPage(authService: authService);

  /// For [MaterialApp.onGenerateRoute].
  Route<void>? onGenerateRoute(RouteSettings settings) {
    final WidgetBuilder? builder = switch (settings.name) {
      AppRoutes.login => (_) => home(),
      AppRoutes.stable => (_) {
        final args = settings.arguments! as StableRouteArgs;
        return HorseSelectionScreen(
          member: args.member,
          repository: repository,
        );
      },
      AppRoutes.dashboard => (_) {
        final args = settings.arguments! as StallRouteArgs;
        return HorseDashboardScreen(
          stall: args.stall,
          member: args.member,
          clock: args.clock,
          repository: repository,
        );
      },
      AppRoutes.reports => (_) {
        final args = settings.arguments! as StallRouteArgs;
        return HorseReportsScreen(
          stall: args.stall,
          member: args.member,
          clock: args.clock,
          repository: repository,
        );
      },
      AppRoutes.dailyReport => (_) {
        final args = settings.arguments! as DailyReportRouteArgs;
        return DailyReportScreen(
          stall: args.stall,
          report: args.report,
          clock: args.clock,
        );
      },
      _ => null,
    };
    if (builder == null) return null;
    return MaterialPageRoute<void>(settings: settings, builder: builder);
  }
}
