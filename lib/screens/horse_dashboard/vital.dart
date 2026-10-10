import 'package:flutter/material.dart';

import '../../l10n/labels.dart';
import '../../models/horse_day.dart';
import '../../theme/app_colors.dart';
import '../../utils/formatters.dart';

/// The colour each vital is drawn in, wherever it appears: its ring, its
/// tile on the wellness card, the dot on its sheet and the figures in it.
/// Each has a deeper shade for the light theme, where the pale one would not
/// read as text.
enum Vital {
  hydration(Color(0xFFE5C595), Color(0xFF85590F)),
  nutrition(Color(0xFFE08A4F), Color(0xFFA8501A)),
  activity(Color(0xFFD4AD74), Color(0xFF7A6235)),
  care(Color(0xFF9DC08B), Color(0xFF46703A));

  const Vital(this._dark, this._light);

  final Color _dark;
  final Color _light;

  Color get tint => AppColors.isDark ? _dark : _light;

  String label(AppLocalizations l) => switch (this) {
    hydration => l.vitalHydration,
    nutrition => l.vitalNutrition,
    activity => l.vitalActivity,
    care => l.vitalCare,
  };

  /// The name on the wellness card's tiles, which follows the design there.
  String shortLabel(AppLocalizations l) => switch (this) {
    hydration => l.vitalWater,
    _ => label(l),
  };
}

/// What one vital shows on the dashboard: the fill of its ring, the figure
/// inside the ring, the figure beside it, and — where the design shows a
/// different one — the figure on the wellness card's tile.
class VitalReading {
  const VitalReading({
    required this.progress,
    required this.ring,
    required this.value,
    String? tile,
  }) : tile = tile ?? ring;

  final double progress;
  final String ring;
  final String value;
  final String tile;
}

/// What each vital shows on the dashboard for [day], in [l]'s words.
Map<Vital, VitalReading> vitalReadings(HorseDay day, AppLocalizations l) {
  final hours = day.activity.hours.toStringAsFixed(1);
  return {
    Vital.hydration: VitalReading(
      progress: day.hydration.progress,
      ring: percentLabel(day.hydration.progress),
      value: l.litresValue('${day.hydration.litres.round()}'),
    ),
    Vital.nutrition: VitalReading(
      progress: day.nutrition.consumed,
      ring: percentLabel(day.nutrition.consumed),
      value: percentLabel(day.nutrition.consumed),
    ),
    Vital.activity: VitalReading(
      progress: day.activity.score,
      ring: l.hoursValue(hours),
      value: l.hoursValue(hours),
      tile: percentLabel(day.activity.score),
    ),
    Vital.care: VitalReading(
      progress: day.care.progress,
      ring: percentLabel(day.care.progress),
      value: l.careDone(day.care.entries.length, day.care.scheduled),
    ),
  };
}
