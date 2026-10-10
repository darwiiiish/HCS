import 'package:flutter/painting.dart';

import 'app_colors.dart';
import 'app_fonts.dart';
import 'type_face.dart';

/// The two typefaces stall telemetry is set in, on the dashboard and over
/// camera footage: the mono for labels and readings, and the serif for
/// headlines and big numbers.
abstract final class TelemetryText {
  static TypeFace get mono =>
      TypeFace(family: AppFonts.mono, color: AppColors.outline, spacing: 0.6);

  static TypeFace get serif => TypeFace(
    family: AppFonts.serif,
    color: AppColors.onSurface,
    weight: FontWeight.w600,
    height: 1.15,
  );
}
