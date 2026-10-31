import 'package:flutter/material.dart';

import '../../../l10n/labels.dart';
import '../../../models/horse_day.dart';
import '../../../theme/app_colors.dart';
import '../../../theme/app_fonts.dart';
import '../../../theme/telemetry_text.dart';
import '../../../widgets/tint_dot.dart';
import '../sheet_parts.dart';
import '../vital.dart';
import 'clip_parts.dart';
import 'goal_sheets.dart';

class ActivitySheet extends StatelessWidget {
  const ActivitySheet({super.key, required this.day, this.onPlay});

  final HorseDay day;

  /// Plays an outing's clips; a tile shows as playable only with one.
  final PlayClip? onPlay;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final move = day.activity;
    final tint = Vital.activity.tint;
    return SheetFrame(
      title: l.activityTitle,
      description: l.activityDescription,
      tint: tint,
      children: [
        SummaryCard(
          label: l.activeTime,
          value: activeLabel(l, move.hours, l.hoursTotal),
          sideLabel: l.goalHours(move.goalHours.toStringAsFixed(1)),
          sideValue: move.goalMet ? l.goalMet : l.goalNotYet,
          tint: tint,
          sideTint: move.goalMet ? Vital.care.tint : Vital.nutrition.tint,
          tapLabel: l.goalWhy,
          onTap: () => showDashboardSheet(
            context,
            MovementGoalSheet(
              goalHours: move.goalHours,
              note: day.goalNotes['activity'],
            ),
            height: 0.7,
          ),
        ),
        if (day.outings.isEmpty)
          QuietLine(text: l.outingsNone)
        else
          for (final outing in day.outings)
            _OutingCard(outing: outing, day: day, tint: tint, onPlay: onPlay),
      ],
    );
  }
}

/// One spell out of the stall: how long it lasted, and the stall camera's
/// clips of the horse walking out and walking back in.
class _OutingCard extends StatelessWidget {
  const _OutingCard({
    required this.outing,
    required this.day,
    required this.tint,
    this.onPlay,
  });

  final Outing outing;
  final HorseDay day;
  final Color tint;
  final PlayClip? onPlay;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AppColors.surfaceContainer.withValues(alpha: 0.7),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(
          color: AppColors.surfaceContainerHigh.withValues(alpha: 0.9),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              TintDot(color: tint, size: 6),
              const SizedBox(width: 9),
              Expanded(
                child: Text(
                  l.outingTitle,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontFamily: AppFonts.sans,
                    fontSize: 14,
                    height: 18 / 14,
                    fontWeight: FontWeight.w700,
                    color: AppColors.onSurface,
                  ),
                ),
              ),
              const SizedBox(width: 10),
              Text(
                minutesLabel(l, (outing.seconds / 60).round()),
                style: TelemetryText.mono(
                  13,
                  color: tint,
                  weight: FontWeight.w700,
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: ClipTile(
                  label: l.outingLeaving,
                  detail: outing.time,
                  tint: tint,
                  thumbnail: clipThumbnail(day, outing.clip),
                  onPlay: watchAction(
                    onPlay,
                    outing.clip,
                    '${l.outingLeaving} · ${outing.time}',
                  ),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                // Still out: nothing yet to show of it coming back.
                child: outing.ongoing
                    ? StillOutTile(tint: tint)
                    : ClipTile(
                        label: l.outingBack,
                        detail: outing.backTime,
                        tint: tint,
                        thumbnail: clipThumbnail(day, outing.returnClip),
                        onPlay: watchAction(
                          onPlay,
                          outing.returnClip,
                          '${l.outingBack} · ${outing.backTime}',
                        ),
                      ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
