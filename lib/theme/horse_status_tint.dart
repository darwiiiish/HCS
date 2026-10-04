import 'package:flutter/painting.dart';

import '../models/horse.dart';
import 'app_colors.dart';

extension HorseStatusTint on HorseStatus {
  /// Colour of the dot beside the horse's status, wherever it is shown: the
  /// horse's card on the stable and its daily report.
  Color get tint => switch (this) {
    HorseStatus.stabled => AppColors.primary,
    HorseStatus.training => const Color(0xFF8FC9A1),
    HorseStatus.turnedOut => const Color(0xFF9FC3E0),
    HorseStatus.veterinary => const Color(0xFFE0A28F),
  };
}
