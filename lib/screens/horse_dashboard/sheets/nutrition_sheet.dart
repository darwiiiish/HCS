import 'package:flutter/material.dart';

import '../../../l10n/labels.dart';
import '../../../models/horse_day.dart';
import '../sheet_parts.dart';
import '../vital.dart';
import 'clip_parts.dart';
import 'goal_sheets.dart';

class NutritionSheet extends StatelessWidget {
  const NutritionSheet({super.key, required this.day, this.onPlay});

  final HorseDay day;

  /// Plays a feed's clip; a tile shows as playable only with one.
  final PlayClip? onPlay;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final food = day.nutrition;
    final tint = Vital.nutrition.tint;
    return SheetFrame(
      title: l.nutritionTitle,
      description: l.nutritionDescription,
      tint: tint,
      children: [
        SummaryCard(
          label: l.eatingTime,
          // To the second, as the dashboard's tile reads it.
          value: spanLabel(l, food.seconds),
          sideLabel: l.frequency,
          sideValue: l.eatingEvents(food.feeds.length),
          tint: tint,
          goal: l.goalValue(spanLabel(l, food.targetSeconds)),
          tapLabel: l.goalWhy,
          onTap: () => showDashboardSheet(
            context,
            EatingGoalSheet(
              goalSeconds: food.targetSeconds,
              note: day.goalNotes['nutrition'],
            ),
            height: 0.7,
          ),
        ),
        if (food.feeds.isEmpty)
          QuietLine(text: l.feedsNone)
        else
          ClipTileGrid(
            tiles: [
              for (final feed in food.feeds)
                ClipTile(
                  label: feed.time,
                  detail: spanLabel(l, feed.seconds),
                  tint: tint,
                  thumbnail: clipThumbnail(day, feed.clip),
                  onPlay: watchAction(
                    onPlay,
                    feed.clip,
                    '${l.nutritionTitle} · ${feed.time}',
                  ),
                ),
            ],
          ),
      ],
    );
  }
}
