import 'package:flutter/material.dart';

import '../../l10n/labels.dart';
import '../../models/horse.dart';
import '../../models/horse_day.dart';
import '../../theme/app_colors.dart';
import '../../theme/telemetry_text.dart';
import '../../utils/formatters.dart';
import 'sheet_parts.dart';
import 'vital.dart';

/// Plays the stall camera's [clip] of an event, under [title].
typedef PlayClip = void Function(String clip, String title);

/// Opens [vital]'s sheet for [horse] over the dashboard, breaking [day] down
/// event by event.
void showVitalSheet(
  BuildContext context, {
  required Vital vital,
  required Horse horse,
  required HorseDay day,
  PlayClip? onPlayClip,
}) {
  final sheet = switch (vital) {
    Vital.hydration => _HydrationSheet(horse: horse, day: day, onPlay: onPlayClip),
    Vital.nutrition => _NutritionSheet(horse: horse, day: day, onPlay: onPlayClip),
    Vital.activity => _ActivitySheet(horse: horse, day: day),
    Vital.care => _CareSheet(horse: horse, day: day, onPlay: onPlayClip),
  };
  showDashboardSheet(context, sheet);
}

/// What a card's watch button does: plays [clip], if there is one to play.
VoidCallback? _watch(PlayClip? play, String? clip, String title) =>
    play == null || clip == null ? null : () => play(clip, title);

class _HydrationSheet extends StatelessWidget {
  const _HydrationSheet({required this.horse, required this.day, this.onPlay});

  final Horse horse;
  final HorseDay day;
  final PlayClip? onPlay;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final water = day.hydration;
    final tint = Vital.hydration.tint;
    return SheetFrame(
      title: l.hydrationTitle,
      source: l.hydrationSource(horse.plate(l)),
      tint: tint,
      children: [
        SummaryCard(
          label: l.totalIntake,
          value: l.litresTotal(water.litres.round()),
          sideLabel: l.frequency,
          sideValue: l.drinkingEvents(water.events.length),
          tint: tint,
        ),
        for (final drink in water.events)
          ClipCard(
            title: drink.time,
            duration: secondsLabel(l, drink.seconds),
            figure: l.litresSpaced(drink.litres.toStringAsFixed(1)),
            tint: tint,
            tags: [l.tagWaterer, drink.time],
            note: l.drinkNote(
              drink.seconds,
              (drink.litres / drink.seconds * 60).toStringAsFixed(1),
            ),
            onWatch: _watch(onPlay, drink.clip, '${l.hydrationTitle} · ${drink.time}'),
          ),
      ],
    );
  }
}

class _NutritionSheet extends StatelessWidget {
  const _NutritionSheet({required this.horse, required this.day, this.onPlay});

  final Horse horse;
  final HorseDay day;
  final PlayClip? onPlay;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final food = day.nutrition;
    final tint = Vital.nutrition.tint;
    return SheetFrame(
      title: l.nutritionTitle,
      source: l.nutritionSource(horse.plate(l)),
      tint: tint,
      children: [
        SummaryCard(
          label: l.dailyIntake,
          value: l.consumedPercent(percentLabel(food.consumed)),
          sideLabel: l.rations,
          sideValue: l.feedsComplete(food.feeds.length),
          tint: tint,
        ),
        for (final feed in food.feeds)
          ClipCard(
            title: feed.name,
            duration: l.durationMinutes(feed.minutes),
            figure: l.kilogramsValue(feed.kilograms.toStringAsFixed(1)),
            tint: tint,
            tags: [l.tagManger, feed.time],
            onWatch: _watch(onPlay, feed.clip, '${feed.name} · ${feed.time}'),
          ),
      ],
    );
  }
}

class _ActivitySheet extends StatelessWidget {
  const _ActivitySheet({required this.horse, required this.day});

  final Horse horse;
  final HorseDay day;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final move = day.activity;
    final tint = Vital.activity.tint;
    return SheetFrame(
      title: l.activityTitle,
      source: l.activitySource(horse.plate(l)),
      tint: tint,
      children: [
        SummaryCard(
          label: l.activeTime,
          value: l.hoursTotal(move.hours.toStringAsFixed(1)),
          sideLabel: l.goalHours(move.goalHours.toStringAsFixed(1)),
          sideValue: move.goalMet ? l.goalMet : l.goalNotYet,
          tint: tint,
          sideTint: move.goalMet ? Vital.care.tint : Vital.nutrition.tint,
        ),
        Row(
          children: [
            Expanded(
              child: _PlaceStat(
                icon: Icons.grid_view_rounded,
                label: l.paddock,
                hours: move.hoursIn(ActivityPlace.paddock),
                tint: tint,
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: _PlaceStat(
                icon: Icons.directions_walk,
                label: l.stallMovement,
                hours: move.hoursIn(ActivityPlace.stall),
                tint: tint,
              ),
            ),
          ],
        ),
        for (final session in move.sessions)
          ClipCard(
            title: session.name,
            figure: minutesLabel(l, session.minutes),
            tint: tint,
            tags: [
              session.place == ActivityPlace.paddock
                  ? l.tagPaddock
                  : horse.plate(l),
              session.time,
            ],
          ),
      ],
    );
  }
}

class _PlaceStat extends StatelessWidget {
  const _PlaceStat({
    required this.icon,
    required this.label,
    required this.hours,
    required this.tint,
  });

  final IconData icon;
  final String label;
  final double hours;
  final Color tint;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.fromLTRB(14, 14, 14, 16),
      decoration: BoxDecoration(
        color: AppColors.surfaceContainer.withValues(alpha: 0.7),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: AppColors.surfaceContainerHigh.withValues(alpha: 0.9),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(icon, size: 14, color: tint),
              const SizedBox(width: 7),
              Expanded(
                child: FittedBox(
                  fit: BoxFit.scaleDown,
                  alignment: AlignmentDirectional.centerStart,
                  child: Text(
                    label.toUpperCase(),
                    maxLines: 1,
                    style: TelemetryText.mono(
                      9.5,
                      color: AppColors.onSurfaceVariant,
                    ),
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Text(
            context.l10n.hoursValue(hours.toStringAsFixed(1)),
            style: TelemetryText.serif(20),
          ),
        ],
      ),
    );
  }
}

class _CareSheet extends StatelessWidget {
  const _CareSheet({required this.horse, required this.day, this.onPlay});

  final Horse horse;
  final HorseDay day;

  /// Plays a visit's clip; the button shows only for visits that have one.
  final PlayClip? onPlay;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final care = day.care;
    final tint = Vital.care.tint;
    final total = care.entries.length;
    return SheetFrame(
      title: l.careTitle,
      source: l.careSource(horse.plate(l), care.groom),
      tint: tint,
      children: [
        SummaryCard(
          label: l.boxEntries,
          value: l.careOf(total, care.scheduled),
          sideLabel: l.timeInBox,
          sideValue: minutesLabel(l, care.minutes),
          tint: tint,
        ),
        for (final (i, entry) in care.entries.indexed)
          ClipCard(
            title: entry.task,
            duration: l.durationMinutes(entry.minutes),
            tint: tint,
            tags: [
              l.tagEntry((total - i).toString().padLeft(2, '0')),
              entry.time,
            ],
            note: entry.note,
            onWatch: _watch(onPlay, entry.clip, '${entry.task} · ${entry.time}'),
          ),
      ],
    );
  }
}
