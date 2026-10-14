import 'package:flutter/material.dart';

import '../../models/horse_report.dart';
import '../../l10n/labels.dart';
import '../../theme/app_colors.dart';
import 'daily_report_text.dart';

/// A moment the stall camera noted: what, where and when.
class MomentCard extends StatelessWidget {
  const MomentCard({super.key, required this.moment});

  final ReportMoment moment;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      container: true,
      excludeSemantics: true,
      label: context.l10n.momentSemantics(
        moment.title,
        moment.time,
        moment.place,
      ),
      child: Container(
        padding: const EdgeInsets.fromLTRB(16, 14, 16, 14),
        decoration: BoxDecoration(
          color: AppColors.surfaceContainer.withValues(alpha: 0.7),
          borderRadius: BorderRadius.circular(12),
          border: Border.all(
            color: AppColors.surfaceContainerHigh.withValues(alpha: 0.9),
          ),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              '${moment.time} • ${moment.place}',
              style: DailyReportText.mono(11, color: AppColors.primary),
            ),
            const SizedBox(height: 2),
            Text(
              moment.title,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: DailyReportText.serif(16, color: AppColors.onSurface),
            ),
          ],
        ),
      ),
    );
  }
}
