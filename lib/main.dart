import 'package:device_preview/device_preview.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';

import 'navigation/app_router.dart';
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
  runApp(
    DevicePreview(
      enabled: !kReleaseMode && _showDevicePreview,
      builder: (context) => const MyApp(),
    ),
  );
}

class MyApp extends StatelessWidget {
  const MyApp({super.key, this.router = const AppRouter()});

  /// Builds every page, and the services they run on.
  final AppRouter router;

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'HCS',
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
      home: router.home(),
      onGenerateRoute: router.onGenerateRoute,
    );
  }
}
