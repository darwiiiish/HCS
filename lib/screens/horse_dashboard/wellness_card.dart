import 'package:flutter/material.dart';

import '../../theme/app_colors.dart';
import '../../l10n/labels.dart';
import 'dashboard_chrome.dart';
import '../../theme/telemetry_text.dart';
import 'progress_ring.dart';
import 'vital.dart';

/// The day's score, and the four figures it is made of.
class WellnessCard extends StatelessWidget {
  const WellnessCard({
    super.key,
    required this.score,
    required this.vitals,
    required this.onOpen,
  });

  final double score;
  final Map<Vital, VitalReading> vitals;
  final ValueChanged<Vital> onOpen;

  @override
  Widget build(BuildContext context) {
    Widget tile(Vital vital) => Expanded(
      child: _MiniStat(
        label: vital.shortLabel(context.l10n),
        value: vitals[vital]!.tile,
        tint: vital.tint,
        onTap: () => onOpen(vital),
      ),
    );

    return DashboardPanel(
      padding: const EdgeInsets.fromLTRB(16, 18, 16, 18),
      child: Row(
        children: [
          SizedBox.square(
            dimension: 104,
            child: ProgressRing(
              progress: score,
              tint: AppColors.primaryContainer,
              stroke: 8,
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text.rich(
                    TextSpan(
                      text: '${(score * 100).round()}',
                      style: TelemetryText.serif(28, weight: FontWeight.w600),
                      children: [
                        TextSpan(
                          text: '%',
                          style: TelemetryText.serif(
                            14,
                            color: AppColors.onSurfaceVariant,
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    context.l10n.score,
                    style: TelemetryText.mono(8.5, spacing: 1.6),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(width: 16),
          Expanded(
            child: Column(
              children: [
                Row(
                  children: [
                    tile(Vital.hydration),
                    const SizedBox(width: 8),
                    tile(Vital.nutrition),
                  ],
                ),
                const SizedBox(height: 8),
                Row(
                  children: [
                    tile(Vital.activity),
                    const SizedBox(width: 8),
                    tile(Vital.care),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _MiniStat extends StatelessWidget {
  const _MiniStat({
    required this.label,
    required this.value,
    required this.tint,
    required this.onTap,
  });

  final String label;
  final String value;
  final Color tint;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: AppColors.surfaceContainerLowest.withValues(alpha: 0.7),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(12),
        side: BorderSide(color: AppColors.surfaceContainerHigh),
      ),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsetsDirectional.fromSTEB(10, 9, 8, 10),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              FittedBox(
                fit: BoxFit.scaleDown,
                child: Text(
                  label.toUpperCase(),
                  maxLines: 1,
                  style: TelemetryText.mono(8.5, spacing: 1),
                ),
              ),
              const SizedBox(height: 6),
              Text(
                value,
                maxLines: 1,
                style: TelemetryText.mono(
                  13,
                  color: tint,
                  weight: FontWeight.w700,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
