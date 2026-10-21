import '../../theme/app_fonts.dart';

import 'package:flutter/material.dart';

import '../../models/horse_day.dart';
import '../../theme/app_colors.dart';
import '../../l10n/labels.dart';
import '../../widgets/horse_glyph.dart';
import 'dashboard_chrome.dart';
import '../../theme/telemetry_text.dart';
import 'vital.dart';

/// What the horse has done most recently today, left to right, the latest
/// lit. A spell the stall camera kept a clip of plays it when tapped.
class BehaviourTimeline extends StatelessWidget {
  const BehaviourTimeline({super.key, required this.entries, this.onPlay});

  /// How many spells fit across the panel.
  static const maxShown = 4;

  /// The day's timeline, oldest first; only the last [maxShown] are shown.
  final List<TimelineEntry> entries;

  /// Plays a spell's clip, under a title.
  final void Function(String clip, String title)? onPlay;

  @override
  Widget build(BuildContext context) {
    if (entries.isEmpty) {
      return DashboardPanel(
        padding: const EdgeInsets.fromLTRB(20, 22, 20, 22),
        child: Text(
          context.l10n.behaviourEmpty,
          textAlign: TextAlign.center,
          style: TextStyle(
            fontFamily: AppFonts.sans,
            fontSize: 13,
            height: 18 / 13,
            color: AppColors.onSurfaceVariant,
          ),
        ),
      );
    }
    final shown = entries.length > maxShown
        ? entries.sublist(entries.length - maxShown)
        : entries;
    final children = <Widget>[];
    for (var i = 0; i < shown.length; i++) {
      if (i > 0) {
        children.add(
          Expanded(
            flex: 2,
            child: Padding(
              // Level with the middle of the 44px icons.
              padding: const EdgeInsets.only(bottom: 34),
              child: Container(
                height: 1,
                margin: const EdgeInsets.symmetric(horizontal: 4),
                color: AppColors.outline.withValues(alpha: 0.35),
              ),
            ),
          ),
        );
      }
      children.add(
        Expanded(
          flex: 5,
          child: _SpellNode(
            entry: shown[i],
            latest: i == shown.length - 1,
            onPlay: onPlay,
          ),
        ),
      );
    }
    return DashboardPanel(
      padding: const EdgeInsets.fromLTRB(8, 18, 8, 16),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.center,
        children: children,
      ),
    );
  }
}

/// [kind]'s mark: a horse for its postures, the usual icons for the rest.
class _KindIcon extends StatelessWidget {
  const _KindIcon({required this.kind, required this.color});

  final BehaviourKind kind;
  final Color color;

  @override
  Widget build(BuildContext context) {
    const size = 22.0;
    return switch (kind) {
      BehaviourKind.standing => HorseGlyph(
        pose: HorsePose.standing,
        size: size,
        color: color,
      ),
      BehaviourKind.lyingDown => HorseGlyph(
        pose: HorsePose.lyingDown,
        size: size,
        color: color,
      ),
      BehaviourKind.rolling => Icon(Icons.sync, size: 20, color: color),
      BehaviourKind.out => Icon(
        Icons.door_front_door_outlined,
        size: 20,
        color: color,
      ),
      BehaviourKind.drinking => Icon(
        Icons.water_drop_outlined,
        size: 20,
        color: color,
      ),
      BehaviourKind.eating => Icon(Icons.grass, size: 20, color: color),
    };
  }
}

class _SpellNode extends StatelessWidget {
  const _SpellNode({required this.entry, required this.latest, this.onPlay});

  final TimelineEntry entry;

  /// The most recent spell, lit.
  final bool latest;
  final void Function(String clip, String title)? onPlay;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final seconds = entry.seconds;
    final when = seconds == null
        ? l.behaviourNow(entry.time)
        : '${entry.time} · ${seconds < 60 ? secondsLabel(l, seconds) : minutesLabel(l, (seconds / 60).round())}';

    final clip = entry.clip;
    final play = clip == null || onPlay == null
        ? null
        : () => onPlay!(clip, '${entry.kind.label(l)} · ${entry.time}');

    final iconColor = latest
        ? AppColors.onPrimary
        : entry.kind == BehaviourKind.rolling
        ? Vital.nutrition.tint
        : AppColors.onSurfaceVariant;

    final node = Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Stack(
          clipBehavior: Clip.none,
          children: [
            Container(
              width: 44,
              height: 44,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: latest
                    ? AppColors.primary
                    : AppColors.surfaceContainerHigh.withValues(alpha: 0.8),
                border: Border.all(
                  color: latest
                      ? AppColors.primaryFixed.withValues(alpha: 0.6)
                      : AppColors.outline.withValues(alpha: 0.25),
                ),
                boxShadow: latest
                    ? [
                        BoxShadow(
                          color: AppColors.primary.withValues(alpha: 0.35),
                          blurRadius: 16,
                          spreadRadius: -2,
                        ),
                      ]
                    : null,
              ),
              child: _KindIcon(kind: entry.kind, color: iconColor),
            ),
            // A small play mark on the corner: there is a clip to watch.
            if (play != null)
              PositionedDirectional(
                end: -3,
                bottom: -3,
                child: Container(
                  width: 18,
                  height: 18,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: AppColors.surfaceContainerLow,
                    border: Border.all(
                      color: AppColors.primary.withValues(alpha: 0.7),
                    ),
                  ),
                  child: Icon(
                    Icons.play_arrow_rounded,
                    size: 12,
                    color: AppColors.primary,
                  ),
                ),
              ),
          ],
        ),
        const SizedBox(height: 10),
        // Shrinks rather than cuts off, with four spells across a phone.
        FittedBox(
          fit: BoxFit.scaleDown,
          child: Text(
            entry.kind.label(l),
            maxLines: 1,
            style: TextStyle(
              fontFamily: AppFonts.sans,
              fontSize: 12,
              height: 16 / 12,
              fontWeight: FontWeight.w700,
              color: latest ? AppColors.primary : AppColors.onSurface,
            ),
          ),
        ),
        const SizedBox(height: 3),
        FittedBox(
          fit: BoxFit.scaleDown,
          child: Text(
            when,
            maxLines: 1,
            style: TelemetryText.mono(9.5, spacing: 0.2),
          ),
        ),
      ],
    );
    if (play == null) return node;
    return Semantics(
      button: true,
      label: l.watchRecording,
      child: InkWell(
        onTap: play,
        borderRadius: BorderRadius.circular(16),
        child: node,
      ),
    );
  }
}
