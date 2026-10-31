import 'package:flutter/material.dart';

import '../../../l10n/labels.dart';
import '../../../models/horse_day.dart';
import '../sheet_parts.dart';
import '../vital.dart';
import 'clip_parts.dart';
import 'goal_sheets.dart';

class CareSheet extends StatelessWidget {
  const CareSheet({super.key, required this.day, this.onPlay});

  final HorseDay day;

  /// Plays a visit's clip; a tile shows as playable only with one.
  final PlayClip? onPlay;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final care = day.care;
    final tint = Vital.care.tint;
    return SheetFrame(
      title: l.careTitle,
      description: l.careDescription,
      tint: tint,
      children: [
        SummaryCard(
          label: l.boxEntries,
          value: l.careOf(care.entries.length, care.scheduled),
          sideLabel: l.timeInBox,
          sideValue: minutesLabel(l, care.minutes),
          tint: tint,
          // With no visits planned there is no goal to explain.
          tapLabel: care.scheduled > 0 ? l.goalWhy : null,
          onTap: care.scheduled > 0
              ? () => showDashboardSheet(
                  context,
                  CareGoalSheet(
                    visits: care.scheduled,
                    note: day.goalNotes['care'],
                  ),
                  height: 0.6,
                )
              : null,
        ),
        if (care.entries.isEmpty)
          QuietLine(text: l.careNone)
        else
          ClipTileGrid(
            tiles: [
              for (final entry in care.entries)
                ClipTile(
                  label: entry.time,
                  detail: minutesLabel(l, entry.minutes),
                  tint: tint,
                  thumbnail: clipThumbnail(day, entry.clip),
                  onPlay: watchAction(
                    onPlay,
                    entry.clip,
                    '${l.careTitle} · ${entry.time}',
                  ),
                ),
            ],
          ),
      ],
    );
  }
}
