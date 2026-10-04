import '../../theme/app_fonts.dart';

import 'package:flutter/material.dart';

import '../../models/horse_day.dart';
import '../../theme/app_colors.dart';
import '../../utils/formatters.dart';
import 'dashboard_chrome.dart';
import '../../theme/telemetry_text.dart';
import 'vital.dart';

/// The horse's last few postures left to right, the one it is in now lit.
class BehaviourTimeline extends StatelessWidget {
  const BehaviourTimeline({super.key, required this.postures});

  final List<Posture> postures;

  @override
  Widget build(BuildContext context) {
    final children = <Widget>[];
    for (var i = 0; i < postures.length; i++) {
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
          child: _PostureNode(
            posture: postures[i],
            current: i == postures.length - 1,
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

class _PostureNode extends StatelessWidget {
  const _PostureNode({required this.posture, required this.current});

  final Posture posture;
  final bool current;

  @override
  Widget build(BuildContext context) {
    final icon = switch (posture.kind) {
      PostureKind.standing => Icons.directions_walk,
      PostureKind.rolling => Icons.sync,
      PostureKind.lyingDown => Icons.bedtime_outlined,
    };
    final minutes = posture.minutes;
    final when = current || minutes == null
        ? '${posture.time} · Now'
        : '${posture.time} · ${minutesLabel(minutes)}';

    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(
          width: 44,
          height: 44,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            color: current
                ? AppColors.primary
                : AppColors.surfaceContainerHigh.withValues(alpha: 0.8),
            border: Border.all(
              color: current
                  ? AppColors.primaryFixed.withValues(alpha: 0.6)
                  : AppColors.outline.withValues(alpha: 0.25),
            ),
            boxShadow: current
                ? [
                    BoxShadow(
                      color: AppColors.primary.withValues(alpha: 0.35),
                      blurRadius: 16,
                      spreadRadius: -2,
                    ),
                  ]
                : null,
          ),
          child: Icon(
            icon,
            size: 20,
            color: current
                ? AppColors.onPrimary
                : posture.kind == PostureKind.rolling
                ? Vital.nutrition.tint
                : AppColors.onSurfaceVariant,
          ),
        ),
        const SizedBox(height: 10),
        Text(
          posture.kind.label,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          style: TextStyle(
            fontFamily: AppFonts.sans,
            fontSize: 12,
            height: 16 / 12,
            fontWeight: FontWeight.w700,
            color: current ? AppColors.primary : AppColors.onSurface,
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
