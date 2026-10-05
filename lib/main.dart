import 'dart:async';

import 'package:device_preview/device_preview.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';

import 'data/api/api_services.dart';
import 'navigation/app_router.dart';
import 'navigation/app_routes.dart';
import 'navigation/route_visibility.dart';
import 'services/auth_scope.dart';
import 'theme/app_colors.dart';
import 'theme/app_fonts.dart';

// DevicePreview wraps the app in a fake phone frame for previewing on a
// desktop or in a browser. It must never turn on for a real phone/tablet
// build, or the app would show a phone-inside-a-phone on real hardware.
final bool _showDevicePreview =
    kIsWeb ||
    defaultTargetPlatform == TargetPlatform.windows ||
    defaultTargetPlatform == TargetPlatform.macOS ||
    defaultTargetPlatform == TargetPlatform.linux;

void main() {
  // The club's API, at API_BASE_URL (see data/api/api_config.dart).
  final services = ApiServices();
  final router = AppRouter(
    repository: services.repository,
    authService: services.auth,
  );
  runApp(
    DevicePreview(
      enabled: !kReleaseMode && _showDevicePreview,
      builder: (context) => MyApp(router: router),
    ),
  );
}

class MyApp extends StatefulWidget {
  const MyApp({super.key, required this.router});

  /// Builds every page, and the services they run on.
  final AppRouter router;

  @override
  State<MyApp> createState() => _MyAppState();
}

class _MyAppState extends State<MyApp> {
  final _navigator = GlobalKey<NavigatorState>();
  final _messenger = GlobalKey<ScaffoldMessengerState>();
  StreamSubscription<void>? _sessionEnded;

  @override
  void initState() {
    super.initState();
    _sessionEnded = widget.router.authService.sessionEnded.listen(
      (_) => _onSessionEnded(),
    );
  }

  @override
  void dispose() {
    _sessionEnded?.cancel();
    super.dispose();
  }

  /// The club signed the member out (deactivated, password reset, or the
  /// session ran out): back to the portal, wherever they were.
  void _onSessionEnded() {
    _navigator.currentState?.returnToLogin();
    _messenger.currentState?.showSnackBar(
      const SnackBar(
        backgroundColor: AppColors.surfaceContainerHigh,
        content: Text(
          'You have been signed out by the club. Sign in again to continue.',
          style: TextStyle(color: AppColors.onSurfaceVariant),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return AuthScope(
      auth: widget.router.authService,
      child: MaterialApp(
        title: 'HCS',
        navigatorKey: _navigator,
        scaffoldMessengerKey: _messenger,
        debugShowCheckedModeBanner: false,
        theme: ThemeData(
          brightness: Brightness.dark,
          fontFamily: AppFonts.sans,
          scaffoldBackgroundColor: AppColors.surface,
          colorScheme: ColorScheme.fromSeed(
            seedColor: AppColors.primary,
            brightness: Brightness.dark,
            surface: AppColors.surface,
            primary: AppColors.primary,
            onPrimary: AppColors.onPrimary,
          ),
        ),
        locale: DevicePreview.locale(context),
        builder: DevicePreview.appBuilder,
        navigatorObservers: [routeVisibility],
        home: widget.router.home(),
        onGenerateRoute: widget.router.onGenerateRoute,
      ),
    );
  }
}
