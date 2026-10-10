import 'package:flutter/material.dart';

import '../../theme/app_colors.dart';
import '../../l10n/labels.dart';
import 'dashboard_chrome.dart';
import '../../theme/telemetry_text.dart';
import 'progress_ring.dart';
import 'vital.dart';

class VitalGrid extends StatelessWidget {
  const VitalGrid({super.key, required this.vitals, required this.onOpen});

  final Map<Vital, VitalReading> vitals;
  final ValueChanged<Vital> onOpen;

  @override
  Widget build(BuildContext context) {
    Widget card(Vital vital) => Expanded(
      child: _VitalCard(
        vital: vital,
        reading: vitals[vital]!,
        onTap: () => onOpen(vital),
      ),
    );

    return Column(
      children: [
        Row(
          children: [
            card(Vital.hydration),
            const SizedBox(width: 12),
            card(Vital.nutrition),
          ],
        ),
        const SizedBox(height: 12),
        Row(
          children: [
            card(Vital.activity),
            const SizedBox(width: 12),
            card(Vital.care),
          ],
        ),
      ],
    );
  }
}

class _VitalCard extends StatelessWidget {
  const _VitalCard({
    required this.vital,
    required this.reading,
    required this.onTap,
  });

  final Vital vital;
  final VitalReading reading;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      label: context.l10n.vitalOpenDetails(
        vital.label(context.l10n),
        reading.value,
      ),
      button: true,
      excludeSemantics: true,
      child: DashboardPanel(
        onTap: onTap,
        radius: 18,
        padding: const EdgeInsetsDirectional.fromSTEB(12, 14, 10, 14),
        child: Row(
          children: [
            SizedBox.square(
              dimension: 48,
              child: ProgressRing(
                progress: reading.progress,
                tint: vital.tint,
                stroke: 4,
                child: FittedBox(
                  fit: BoxFit.scaleDown,
                  child: Padding(
                    padding: const EdgeInsets.all(6),
                    child: Text(
                      reading.ring,
                      style: TelemetryText.mono(
                        10.5,
                        color: AppColors.onSurface,
                        weight: FontWeight.w700,
                        spacing: 0,
                      ),
                    ),
                  ),
                ),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  FittedBox(
                    fit: BoxFit.scaleDown,
                    child: Text(
                      vital.label(context.l10n).toUpperCase(),
                      maxLines: 1,
                      style: TelemetryText.mono(9, spacing: 0.9),
                    ),
                  ),
                  const SizedBox(height: 4),
                  FittedBox(
                    fit: BoxFit.scaleDown,
                    alignment: AlignmentDirectional.centerStart,
                    child: Text(
                      reading.value,
                      maxLines: 1,
                      style: TelemetryText.serif(19, weight: FontWeight.w700),
                    ),
                  ),
                ],
              ),
            ),
            Icon(
              Directionality.of(context) == TextDirection.ltr
                  ? Icons.chevron_right
                  : Icons.chevron_left,
              size: 18,
              color: AppColors.outline.withValues(alpha: 0.8),
            ),
          ],
        ),
      ),
    );
  }
}
