import 'package:flutter/material.dart';

import '../../models/horse_day.dart';
import '../../utils/formatters.dart';

/// The colour each vital is drawn in, wherever it appears: its ring, its
/// tile on the wellness card, the dot on its sheet and the figures in it.
enum Vital {
  hydration('Hydration', 'Water', Color(0xFFE5C595)),
  nutrition('Nutrition', 'Nutrition', Color(0xFFE08A4F)),
  activity('Activity', 'Activity', Color(0xFFD4AD74)),
  care('Daily Care', 'Daily Care', Color(0xFF9DC08B));

  const Vital(this.label, this.shortLabel, this.tint);

  final String label;

  /// The name on the wellness card's tiles, which follows the design there.
  final String shortLabel;
  final Color tint;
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

/// What each vital shows on the dashboard for [day].
Map<Vital, VitalReading> vitalReadings(HorseDay day) => {
  Vital.hydration: VitalReading(
    progress: day.hydration.progress,
    ring: percentLabel(day.hydration.progress),
    value: '${day.hydration.litres.round()}L',
  ),
  Vital.nutrition: VitalReading(
    progress: day.nutrition.consumed,
    ring: percentLabel(day.nutrition.consumed),
    value: percentLabel(day.nutrition.consumed),
  ),
  Vital.activity: VitalReading(
    progress: day.activity.score,
    ring: '${day.activity.hours.toStringAsFixed(1)}h',
    value: '${day.activity.hours.toStringAsFixed(1)}h',
    tile: percentLabel(day.activity.score),
  ),
  Vital.care: VitalReading(
    progress: day.care.progress,
    ring: percentLabel(day.care.progress),
    value: '${day.care.entries.length}/${day.care.scheduled} Done',
  ),
};
