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

/// Time out of the stall: under an hour in minutes, so a short outing never
/// reads as 0.0; from an hour, in hours, as [inHours] words them.
String activeLabel(
  AppLocalizations l,
  double hours,
  String Function(String hours) inHours,
) => hours < 1
    ? minutesLabel(l, (hours * 60).round())
    : inHours(hours.toStringAsFixed(1));

/// What each vital shows on the dashboard for [day], in [l]'s words.
Map<Vital, VitalReading> vitalReadings(HorseDay day, AppLocalizations l) {
  final active = activeLabel(l, day.activity.hours, l.hoursValue);
  return {
    // Water and feed as time spent, against a full day's standard.
    Vital.hydration: VitalReading(
      progress: day.hydration.progress,
      ring: percentLabel(day.hydration.progress),
      value: spanLabel(l, day.hydration.seconds),
    ),
    Vital.nutrition: VitalReading(
      progress: day.nutrition.progress,
      ring: percentLabel(day.nutrition.progress),
      value: spanLabel(l, day.nutrition.seconds),
    ),
    Vital.activity: VitalReading(
      progress: day.activity.score,
      ring: active,
      value: active,
      tile: percentLabel(day.activity.score),
    ),
    Vital.care: VitalReading(
      progress: day.care.progress,
      ring: percentLabel(day.care.progress),
      value: l.careDone(day.care.entries.length, day.care.scheduled),
    ),
  };
}
