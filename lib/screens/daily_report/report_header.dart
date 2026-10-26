import 'package:flutter/material.dart';

import '../../services/app_tour.dart';
import '../../widgets/tour_target.dart';
import '../../theme/app_colors.dart';
import '../../l10n/labels.dart';
import 'daily_report_text.dart';

/// Back at the start, the day the report is for in the middle, and [action]
/// — the way to share it — at the end.
class ReportHeader extends StatelessWidget {
  const ReportHeader({
    super.key,
    required this.title,
    required this.onBack,
    this.action,
  });

  final String title;
  final VoidCallback onBack;

  /// At most as wide as the back button, so the date stays centred.
  final Widget? action;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(12, 8, 12, 0),
      child: Row(
        children: [
          TourTarget(
            stop: TourStop.reportBack,
            onActivate: onBack,
            child: _IconButton(
              icon: Icons.arrow_back,
              label: context.l10n.backToReports,
              onTap: onBack,
            ),
          ),
          Expanded(
            child: TourTarget(
              stop: TourStop.reportDay,
              child: Text(
                title,
                textAlign: TextAlign.center,
                style: DailyReportText.mono(
                  11,
                  color: AppColors.primary,
                  weight: FontWeight.w700,
                ),
              ),
            ),
          ),
          SizedBox(
            width: 48,
            child: switch (action) {
              final action? => TourTarget(
                stop: TourStop.reportShare,
                child: action,
              ),
              null => null,
            },
          ),
        ],
      ),
    );
  }
}

class _IconButton extends StatelessWidget {
  const _IconButton({
    required this.icon,
    required this.label,
    required this.onTap,
  });

  final IconData icon;
  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      label: label,
      button: true,
      excludeSemantics: true,
      child: IconButton(
        onPressed: onTap,
        icon: Icon(icon, size: 20),
        color: AppColors.onSurfaceVariant,
        splashRadius: 20,
      ),
    );
  }
}
