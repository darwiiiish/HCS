import 'package:flutter/material.dart';

/// One full set of the app's colours: the HCS "saddle leather / obsidian"
/// look in [dark], and its daylight counterpart, parchment and tan leather,
/// in [light]. Both carry the same tokens, so a screen never asks which one
/// it is drawn in.
class AppPalette {
  const AppPalette({
    required this.brightness,
    required this.surface,
    required this.surfaceContainerLowest,
    required this.surfaceContainerLow,
    required this.surfaceContainer,
    required this.surfaceContainerHigh,
    required this.onSurface,
    required this.onSurfaceVariant,
    required this.outline,
    required this.outlineVariant,
    required this.primary,
    required this.primaryContainer,
    required this.primaryFixed,
    required this.onPrimary,
    required this.error,
    required this.wordmarkGradient,
    required this.scrim,
    required this.shadowStrength,
  });

  final Brightness brightness;

  final Color surface;
  final Color surfaceContainerLowest;
  final Color surfaceContainerLow;
  final Color surfaceContainer;
  final Color surfaceContainerHigh;

  final Color onSurface;
  final Color onSurfaceVariant;
  final Color outline;
  final Color outlineVariant;

  final Color primary;
  final Color primaryContainer;
  final Color primaryFixed;
  final Color onPrimary;

  /// A field's or a form's error, readable on every surface above.
  final Color error;

  /// Vertical sweep used by the oversized "HCS" wordmark.
  final List<Color> wordmarkGradient;

  /// Laid over the page behind a sheet, a dialog or an open menu.
  final Color scrim;

  /// How dark a drop shadow falls, as a multiple of the opacity each one
  /// asks for: full in the dark, lighter on a pale page.
  final double shadowStrength;

  bool get isDark => brightness == Brightness.dark;

  /// The palette the mockups were drawn in, and the app's default.
  static const dark = AppPalette(
    brightness: Brightness.dark,
    surface: Color(0xFF161311),
    surfaceContainerLowest: Color(0xFF110E0C),
    surfaceContainerLow: Color(0xFF1E1B19),
    surfaceContainer: Color(0xFF221F1D),
    surfaceContainerHigh: Color(0xFF2D2927),
    onSurface: Color(0xFFE9E1DD),
    onSurfaceVariant: Color(0xFFD2C4B5),
    outline: Color(0xFF9B8F81),
    outlineVariant: Color(0xFF4F453A),
    primary: Color(0xFFECBF84),
    primaryContainer: Color(0xFFC59B63),
    primaryFixed: Color(0xFFFFDDB4),
    onPrimary: Color(0xFF452B00),
    error: Color(0xFFFFB4AB),
    wordmarkGradient: [Color(0xFFF5D9AA), Color(0xFFC59B63), Color(0xFF8D6937)],
    scrim: Color.from(alpha: 0.72, red: 0, green: 0, blue: 0),
    shadowStrength: 1,
  );

  /// The same leather by daylight: a parchment page, with the gold deepened
  /// to tan so that it still reads as text on it.
  static const light = AppPalette(
    brightness: Brightness.light,
    surface: Color(0xFFF7F1EA),
    surfaceContainerLowest: Color(0xFFFFFCF8),
    surfaceContainerLow: Color(0xFFF1E9E0),
    surfaceContainer: Color(0xFFEBE2D8),
    surfaceContainerHigh: Color(0xFFE2D7CB),
    onSurface: Color(0xFF201A15),
    onSurfaceVariant: Color(0xFF51463B),
    outline: Color(0xFF766A5E),
    outlineVariant: Color(0xFFD5C7B8),
    primary: Color(0xFF7D5419),
    primaryContainer: Color(0xFF9A6E32),
    primaryFixed: Color(0xFF5E3D0B),
    onPrimary: Color(0xFFFFFFFF),
    error: Color(0xFFB3261E),
    wordmarkGradient: [Color(0xFFB98A4A), Color(0xFF8D6937), Color(0xFF5E4421)],
    scrim: Color.from(alpha: 0.4, red: 0.13, green: 0.1, blue: 0.08),
    shadowStrength: 0.4,
  );
}

/// The colours the app is drawn in right now, by token.
///
/// They come from [palette], which [ThemeController] sets to the member's
/// choice of [AppPalette.dark] or [AppPalette.light] and then rebuilds the
/// whole app, so every screen is drawn again in it. Nothing here is
/// `const` for that reason: a colour baked into a const widget would keep
/// the palette it was compiled with.
///
/// What is drawn over camera footage is not the page, and keeps
/// [AppPalette.dark] in either theme.
abstract final class AppColors {
  static AppPalette palette = AppPalette.dark;

  static bool get isDark => palette.isDark;

  static Color get surface => palette.surface;
  static Color get surfaceContainerLowest => palette.surfaceContainerLowest;
  static Color get surfaceContainerLow => palette.surfaceContainerLow;
  static Color get surfaceContainer => palette.surfaceContainer;
  static Color get surfaceContainerHigh => palette.surfaceContainerHigh;

  static Color get onSurface => palette.onSurface;
  static Color get onSurfaceVariant => palette.onSurfaceVariant;
  static Color get outline => palette.outline;
  static Color get outlineVariant => palette.outlineVariant;

  static Color get primary => palette.primary;
  static Color get primaryContainer => palette.primaryContainer;
  static Color get primaryFixed => palette.primaryFixed;
  static Color get onPrimary => palette.onPrimary;

  static Color get error => palette.error;

  static List<Color> get wordmarkGradient => palette.wordmarkGradient;

  /// The gold of OPEN DASHBOARD, the stable's call to action: light gold
  /// under the dark theme's near-black label; on the light theme the label
  /// is near-white, so the gold deepens.
  static List<Color> get actionGradient => isDark
      ? const [Color(0xFFD3A469), Color(0xFFB88B50)]
      : [primaryContainer, primary];

  /// The same gold, flat: for the buttons and marks that act alongside it.
  static Color get action =>
      Color.lerp(actionGradient.first, actionGradient.last, 0.5)!;

  /// What is written or drawn on [action].
  static Color get onAction => surfaceContainerLowest;

  static Color get scrim => palette.scrim;

  /// A drop shadow cast onto the page, [opacity] as dark as it would fall in
  /// the dark theme.
  static Color shadow(double opacity) =>
      Colors.black.withValues(alpha: opacity * palette.shadowStrength);
}
