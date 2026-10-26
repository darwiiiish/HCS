import 'package:flutter/material.dart';

import '../../theme/app_colors.dart';
import '../../l10n/labels.dart';
import 'dashboard_chrome.dart';
import '../../theme/telemetry_text.dart';
import 'progress_ring.dart';
import 'vital.dart';

/// The day's score, and the four figures it is made of. Only a glance: the
/// vitality cards under it are the ones that open.
class WellnessCard extends StatelessWidget {
  const WellnessCard({super.key, required this.vitals});

  final Map<Vital, VitalReading> vitals;

  /// The average of the four tiles' percentages, as they read: 21%, 1%, 32%
  /// and 0% make 13.5%, so the sum a member does on the card comes out.
  double get score {
    final percents = [
      for (final vital in Vital.values) (vitals[vital]!.progress * 100).round(),
    ];
    return percents.reduce((a, b) => a + b) / percents.length;
  }

  @override
  Widget build(BuildContext context) {
    final score = this.score;
    Widget tile(Vital vital) => Expanded(
      child: _MiniStat(
        label: vital.shortLabel(context.l10n),
        value: vitals[vital]!.tile,
        tint: vital.tint,
      ),
    );

    return DashboardPanel(
      padding: const EdgeInsets.fromLTRB(16, 18, 16, 18),
      child: Row(
        children: [
          SizedBox.square(
            dimension: 104,
            child: ProgressRing(
              progress: score / 100,
              tint: AppColors.primaryContainer,
              stroke: 8,
              // Scaled down to fit inside the ring when the phone's text is large.
              child: FittedBox(
                fit: BoxFit.scaleDown,
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text.rich(
                      TextSpan(
                        // A whole number when it is one, else to a tenth.
                        text: score == score.roundToDouble()
                            ? '${score.round()}'
                            : score.toStringAsFixed(1),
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
  });

  final String label;
  final String value;
  final Color tint;

  @override
  Widget build(BuildContext context) {
    return Container(
      // Less the border's 1px, which a Container lays out inside its padding.
      padding: const EdgeInsetsDirectional.fromSTEB(9, 8, 7, 9),
      decoration: BoxDecoration(
        color: AppColors.surfaceContainerLowest.withValues(alpha: 0.7),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.surfaceContainerHigh),
      ),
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
            style: TelemetryText.mono(13, color: tint, weight: FontWeight.w700),
          ),
        ],
      ),
    );
  }
}
