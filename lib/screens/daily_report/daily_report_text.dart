import 'package:flutter/painting.dart';

import '../../theme/app_colors.dart';
import '../../theme/app_fonts.dart';
import '../../theme/type_face.dart';

/// Figures that met their mark.
Color get goodTint =>
    AppColors.isDark ? const Color(0xCC34D399) : const Color(0xFF1F7A55);

/// The typefaces the daily report is set in.
abstract final class DailyReportText {
  static TypeFace get serif => TypeFace(
    family: AppFonts.serif,
    color: AppColors.onSurface,
    height: 1.2,
    style: FontStyle.normal,
  );

  /// The small spaced-out capitals the report labels things with.
  static TypeFace get label => TypeFace(
    family: AppFonts.sans,
    color: AppColors.onSurfaceVariant.withValues(alpha: 0.75),
    weight: FontWeight.w600,
    spacing: 1.6,
  );

  static TypeFace get mono => TypeFace(
    family: AppFonts.mono,
    color: AppColors.onSurfaceVariant,
    spacing: 1,
  );
}
