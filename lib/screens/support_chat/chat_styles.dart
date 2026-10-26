import 'package:flutter/material.dart';

import '../../theme/app_colors.dart';
import '../../theme/app_fonts.dart';
import '../../theme/type_face.dart';

SnackBar chatSnack(String text) => SnackBar(
  backgroundColor: AppColors.surfaceContainerHigh,
  content: Text(text, style: TextStyle(color: AppColors.onSurface)),
);

TextStyle get chatBodyStyle => TextStyle(
  fontFamily: AppFonts.sans,
  fontSize: 14,
  height: 20 / 14,
  color: AppColors.onSurfaceVariant,
);

TextStyle get chatInputStyle => TextStyle(
  fontFamily: AppFonts.sans,
  fontSize: 15,
  color: AppColors.onSurface,
);

TextStyle get chatCaptionStyle => TextStyle(
  fontFamily: AppFonts.mono,
  fontSize: kMinFontSize,
  height: 1.3,
  letterSpacing: tracking(0.6),
  color: AppColors.outline,
);
