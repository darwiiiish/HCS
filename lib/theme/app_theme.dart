import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import 'app_colors.dart';
import 'app_fonts.dart';

/// The Material theme under the app's own widgets, in [palette]: what Flutter
/// draws on its own (dialogs, snack bars, ripples, the text cursor) matches
/// the screens around it.
ThemeData appTheme(AppPalette palette) => ThemeData(
  brightness: palette.brightness,
  fontFamily: AppFonts.sans,
  scaffoldBackgroundColor: palette.surface,
  colorScheme: ColorScheme.fromSeed(
    seedColor: palette.primary,
    brightness: palette.brightness,
    surface: palette.surface,
    primary: palette.primary,
    onPrimary: palette.onPrimary,
  ),
);

/// The phone's status and navigation bar icons, light on the dark palette
/// and dark on the light one, so they can be read over either.
SystemUiOverlayStyle systemBarsFor(AppPalette palette) => SystemUiOverlayStyle(
  statusBarIconBrightness: palette.isDark ? Brightness.light : Brightness.dark,
  systemNavigationBarIconBrightness: palette.isDark
      ? Brightness.light
      : Brightness.dark,
  // iOS asks the opposite question: how bright the bar's background is.
  statusBarBrightness: palette.brightness,
);
