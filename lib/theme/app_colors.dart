import 'package:flutter/material.dart';

/// The HCS "saddle leather / obsidian" palette, mirroring the design tokens
/// used by the reference markup so screens can stay 1:1 with the mockups.
class AppColors {
  const AppColors._();

  static const surface = Color(0xFF161311);
  static const surfaceContainerLowest = Color(0xFF110E0C);
  static const surfaceContainerLow = Color(0xFF1E1B19);
  static const surfaceContainer = Color(0xFF221F1D);
  static const surfaceContainerHigh = Color(0xFF2D2927);

  static const onSurface = Color(0xFFE9E1DD);
  static const onSurfaceVariant = Color(0xFFD2C4B5);
  static const outline = Color(0xFF9B8F81);
  static const outlineVariant = Color(0xFF4F453A);

  static const primary = Color(0xFFECBF84);
  static const primaryContainer = Color(0xFFC59B63);
  static const primaryFixed = Color(0xFFFFDDB4);
  static const onPrimary = Color(0xFF452B00);

  /// Vertical sweep used by the oversized "HCS" wordmark.
  static const wordmarkGradient = [
    Color(0xFFF5D9AA),
    Color(0xFFC59B63),
    Color(0xFF8D6937),
  ];
}
