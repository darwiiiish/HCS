import 'package:flutter/material.dart';

import '../../models/horse_day.dart';
import 'sheet_parts.dart';
import 'sheets/activity_sheet.dart';
import 'sheets/care_sheet.dart';
import 'sheets/clip_parts.dart';
import 'sheets/hydration_sheet.dart';
import 'sheets/nutrition_sheet.dart';
import 'vital.dart';

export 'sheets/clip_parts.dart' show PlayClip;

/// Opens [vital]'s sheet over the dashboard, breaking [day] down event by
/// event.
void showVitalSheet(
  BuildContext context, {
  required Vital vital,
  required HorseDay day,
  PlayClip? onPlayClip,
}) {
  final sheet = switch (vital) {
    Vital.hydration => HydrationSheet(day: day, onPlay: onPlayClip),
    Vital.nutrition => NutritionSheet(day: day, onPlay: onPlayClip),
    Vital.activity => ActivitySheet(day: day, onPlay: onPlayClip),
    Vital.care => CareSheet(day: day, onPlay: onPlayClip),
  };
  showDashboardSheet(context, sheet);
}
