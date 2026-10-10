import 'package:flutter/painting.dart';

import '../../theme/app_colors.dart';
import '../../theme/app_fonts.dart';
import '../../theme/type_face.dart';

/// The typefaces the reports are set in.
abstract final class ReportsText {
  static TypeFace get serif => TypeFace(
    family: AppFonts.serif,
    color: AppColors.onSurface,
    height: 1.25,
  );

  /// The small spaced-out capitals the screen labels things with.
  static TypeFace get label => TypeFace(
    family: AppFonts.sans,
    color: AppColors.onSurfaceVariant,
    weight: FontWeight.w600,
    spacing: 1.3,
  );
}
