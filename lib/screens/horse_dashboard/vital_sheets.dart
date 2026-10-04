import 'package:flutter/material.dart';

import '../../config/stall_camera.dart';
import '../../models/horse.dart';
import '../../models/horse_day.dart';
import '../../theme/app_colors.dart';
import '../../theme/telemetry_text.dart';
import '../../utils/formatters.dart';
import 'sheet_parts.dart';
import 'vital.dart';

/// Opens [vital]'s sheet for [stall] over the dashboard, breaking [day] down
/// event by event.
void showVitalSheet(
  BuildContext context, {
  required Vital vital,
  required Stall stall,
  required HorseDay day,
}) {
  final sheet = switch (vital) {
    Vital.hydration => _HydrationSheet(stall: stall, day: day),
    Vital.nutrition => _NutritionSheet(stall: stall, day: day),
    Vital.activity => _ActivitySheet(stall: stall, day: day),
    Vital.care => _CareSheet(stall: stall, day: day),
  };
  showDashboardSheet(context, sheet);
}

class _HydrationSheet extends StatelessWidget {
  const _HydrationSheet({required this.stall, required this.day});

  final Stall stall;
  final HorseDay day;

  @override
  Widget build(BuildContext context) {
    final water = day.hydration;
    final tint = Vital.hydration.tint;
    return SheetFrame(
      title: 'Hydration Telemetry',
      source: '${stall.plate} • Automatic waterer sensor',
      tint: tint,
      children: [
        SummaryCard(
          label: 'Total intake',
          value: '${water.litres.round()} Litres',
          sideLabel: 'Frequency',
          sideValue: '${water.events.length} Drinking Events',
          tint: tint,
        ),
        for (final (i, drink) in water.events.indexed)
          ClipCard(
            title: drink.time,
            duration: drink.durationLabel,
            figure: '${drink.litres.toStringAsFixed(1)} L',
            tint: tint,
            frame: stall.clipFrame,
            frameAlignment: clipCropFor(i),
            tags: ['WATERER', drink.time],
            viewerTitle: 'Drink at the waterer',
            note:
                '${drink.seconds}s at the waterer · '
                '~${(drink.litres / drink.seconds * 60).toStringAsFixed(1)} L/min',
          ),
      ],
    );
  }
}

class _NutritionSheet extends StatelessWidget {
  const _NutritionSheet({required this.stall, required this.day});

  final Stall stall;
  final HorseDay day;

  @override
  Widget build(BuildContext context) {
    final food = day.nutrition;
    final tint = Vital.nutrition.tint;
    return SheetFrame(
      title: 'Nutrition Intake & Feeding',
      source: '${stall.plate} • Feed manger & precision scale',
      tint: tint,
      children: [
        SummaryCard(
          label: 'Daily intake',
          value: '${percentLabel(food.consumed)} Consumed',
          sideLabel: 'Rations',
          sideValue: '${food.feeds.length} Feeds Complete',
          tint: tint,
        ),
        for (final (i, feed) in food.feeds.indexed)
          ClipCard(
            title: feed.name,
            duration: '${feed.minutes}m',
            figure: '${feed.kilograms.toStringAsFixed(1)} kg',
            tint: tint,
            frame: stall.clipFrame,
            frameAlignment: clipCropFor(i + 1),
            tags: ['MANGER', feed.time],
            viewerTitle: feed.name,
          ),
      ],
    );
  }
}

class _ActivitySheet extends StatelessWidget {
  const _ActivitySheet({required this.stall, required this.day});

  final Stall stall;
  final HorseDay day;

  @override
  Widget build(BuildContext context) {
    final move = day.activity;
    final tint = Vital.activity.tint;
    return SheetFrame(
      title: 'Daily Movement & Activity',
      source: '${stall.plate} & North paddock • Motion AI',
      tint: tint,
      children: [
        SummaryCard(
          label: 'Active time',
          value: '${move.hours.toStringAsFixed(1)} Hours',
          sideLabel: 'Goal ${move.goalHours.toStringAsFixed(1)}h',
          sideValue: move.goalMet ? 'Met' : 'Not yet',
          tint: tint,
          sideTint: move.goalMet ? Vital.care.tint : Vital.nutrition.tint,
        ),
        Row(
          children: [
            Expanded(
              child: _PlaceStat(
                icon: Icons.grid_view_rounded,
                label: 'Paddock',
                hours: move.hoursIn(ActivityPlace.paddock),
                tint: tint,
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: _PlaceStat(
                icon: Icons.directions_walk,
                label: 'Stall movement',
                hours: move.hoursIn(ActivityPlace.stall),
                tint: tint,
              ),
            ),
          ],
        ),
        for (final (i, session) in move.sessions.indexed)
          ClipCard(
            title: session.name,
            figure: minutesLabel(session.minutes),
            tint: tint,
            frame: session.place == ActivityPlace.stall
                ? stall.clipFrame
                : stall.liveFrame,
            frameAlignment: clipCropFor(i + 2),
            tags: [
              session.place == ActivityPlace.paddock ? 'PADDOCK' : stall.plate,
              session.time,
            ],
            viewerTitle: session.name,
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
                  alignment: Alignment.centerLeft,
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
          Text('${hours.toStringAsFixed(1)}h', style: TelemetryText.serif(20)),
        ],
      ),
    );
  }
}

class _CareSheet extends StatelessWidget {
  const _CareSheet({required this.stall, required this.day});

  final Stall stall;
  final HorseDay day;

  @override
  Widget build(BuildContext context) {
    final care = day.care;
    final tint = Vital.care.tint;
    final total = care.entries.length;
    return SheetFrame(
      title: 'Daily Care & Groom Log',
      source: '${stall.plate} • Groom ${care.groom}',
      tint: tint,
      children: [
        SummaryCard(
          label: 'Box entries',
          value: '$total of ${care.scheduled} Done',
          sideLabel: 'Time in box',
          sideValue: minutesLabel(care.minutes),
          tint: tint,
        ),
        for (final (i, entry) in care.entries.indexed)
          ClipCard(
            title: entry.task,
            duration: '${entry.minutes}m',
            tint: tint,
            frame: i.isEven ? stall.clipFrame : stall.liveFrame,
            frameAlignment: clipCropFor(i),
            tags: [
              'ENTRY ${(total - i).toString().padLeft(2, '0')}',
              entry.time,
            ],
            viewerTitle: entry.task,
            note: entry.note,
            noteTrailing: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(Icons.verified_outlined, size: 13, color: tint),
                const SizedBox(width: 4),
                Text(
                  'Verified',
                  style: TelemetryText.mono(
                    10,
                    color: tint,
                    weight: FontWeight.w700,
                  ),
                ),
              ],
            ),
          ),
      ],
    );
  }
}
