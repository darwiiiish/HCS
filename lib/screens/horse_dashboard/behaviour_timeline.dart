import '../../theme/app_fonts.dart';

import 'package:flutter/material.dart';

import '../../models/horse_day.dart';
import '../../theme/app_colors.dart';
import '../../l10n/labels.dart';
import '../../widgets/horse_glyph.dart';
import 'dashboard_chrome.dart';
import '../../theme/telemetry_text.dart';
import 'vital.dart';

/// Everything the horse has done today, from midnight at the start to now at
/// the end, the latest lit. It opens on now; earlier spells are a swipe
/// back. Only to read: the clips are in the vitality sheets.
class BehaviourTimeline extends StatelessWidget {
  const BehaviourTimeline({super.key, required this.entries});

  /// Each spell's width, and the link between two.
  static const nodeWidth = 76.0;
  static const linkWidth = 18.0;

  /// The day's timeline, oldest first.
  final List<TimelineEntry> entries;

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
    final children = <Widget>[];
    for (var i = 0; i < entries.length; i++) {
      if (i > 0) {
        children.add(
          Padding(
            // Level with the middle of the 44px icons.
            padding: const EdgeInsets.only(bottom: 34),
            child: Container(
              width: linkWidth,
              height: 1,
              color: AppColors.outline.withValues(alpha: 0.35),
            ),
          ),
        );
      }
      children.add(
        SizedBox(
          width: nodeWidth,
          child: _SpellNode(entry: entries[i], latest: i == entries.length - 1),
        ),
      );
    }
    return DashboardPanel(
      padding: const EdgeInsets.fromLTRB(8, 18, 8, 16),
      // Earlier spells fade out at the start edge rather than end in a cut.
      child: ShaderMask(
        blendMode: BlendMode.dstIn,
        shaderCallback: (bounds) => LinearGradient(
          begin: AlignmentDirectional.centerStart.resolve(
            Directionality.of(context),
          ),
          end: AlignmentDirectional.centerEnd.resolve(
            Directionality.of(context),
          ),
          colors: const [Color(0x00000000), Color(0xFF000000)],
          stops: [0, 28 / bounds.width],
        ).createShader(bounds),
        child: LayoutBuilder(
          builder: (context, constraints) => SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            // Starts at the end, on now, and stays there as the day grows.
            reverse: true,
            child: ConstrainedBox(
              // A short day sits in the middle of the panel.
              constraints: BoxConstraints(minWidth: constraints.maxWidth),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: children,
              ),
            ),
          ),
        ),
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
      BehaviourKind.out => Icon(Icons.logout_rounded, size: 20, color: color),
      BehaviourKind.back => Icon(Icons.login_rounded, size: 20, color: color),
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
  const _SpellNode({required this.entry, required this.latest});

  final TimelineEntry entry;

  /// The most recent spell, lit.
  final bool latest;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final seconds = entry.seconds;
    // Back in is a moment: just when.
    final when = entry.kind == BehaviourKind.back
        ? entry.time
        : seconds == null
        ? l.behaviourNow(entry.time)
        : '${entry.time} · ${seconds < 60 ? secondsLabel(l, seconds) : minutesLabel(l, (seconds / 60).round())}';

    final iconColor = latest
        ? AppColors.onPrimary
        : entry.kind == BehaviourKind.rolling
        ? Vital.nutrition.tint
        : AppColors.onSurfaceVariant;

    return Column(
      mainAxisSize: MainAxisSize.min,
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
  }
}
