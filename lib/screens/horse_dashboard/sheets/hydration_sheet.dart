import 'package:flutter/material.dart';

import '../../../l10n/labels.dart';
import '../../../models/horse_day.dart';
import '../sheet_parts.dart';
import '../vital.dart';
import 'clip_parts.dart';
import 'goal_sheets.dart';

class HydrationSheet extends StatelessWidget {
  const HydrationSheet({super.key, required this.day, this.onPlay});

  final HorseDay day;

  /// Plays a drink's clip; a tile shows as playable only with one.
  final PlayClip? onPlay;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final water = day.hydration;
    final tint = Vital.hydration.tint;
    final seconds = water.events.fold(0, (sum, e) => sum + e.seconds);
    return SheetFrame(
      title: l.hydrationTitle,
      description: l.hydrationDescription,
      tint: tint,
      children: [
        SummaryCard(
          label: l.drinkingTime,
          // An hour or more reads in hours and minutes, not 75m 3s.
          value: seconds >= 3600
              ? minutesLabel(l, seconds ~/ 60)
              : secondsLabel(l, seconds),
          sideLabel: l.frequency,
          sideValue: l.drinkingEvents(water.events.length),
          tint: tint,
          goal: l.goalValue(spanLabel(l, water.targetSeconds)),
          tapLabel: l.goalWhy,
          onTap: () => showDashboardSheet(
            context,
            DrinkingGoalSheet(
              goalSeconds: water.targetSeconds,
              note: day.goalNotes['hydration'],
            ),
            height: 0.7,
          ),
        ),
        if (water.events.isEmpty)
          QuietLine(text: l.drinksNone)
        else
          ClipTileGrid(
            tiles: [
              for (final drink in water.events)
                ClipTile(
                  label: drink.time,
                  detail: secondsLabel(l, drink.seconds),
                  tint: tint,
                  thumbnail: clipThumbnail(day, drink.clip),
                  onPlay: watchAction(
                    onPlay,
                    drink.clip,
                    '${l.hydrationTitle} · ${drink.time}',
                  ),
                ),
            ],
          ),
      ],
    );
  }
}
