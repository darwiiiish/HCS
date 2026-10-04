import 'package:flutter/material.dart';

import '../../theme/app_colors.dart';
import 'daily_report_text.dart';

/// Back on the left and the day the report is for in the middle.
class ReportHeader extends StatelessWidget {
  const ReportHeader({super.key, required this.title, required this.onBack});

  final String title;
  final VoidCallback onBack;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(12, 8, 12, 0),
      child: Row(
        children: [
          _IconButton(
            icon: Icons.arrow_back,
            label: 'Back to the reports',
            onTap: onBack,
          ),
          Expanded(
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
          // As wide as the back button, so the date stays centred.
          const SizedBox(width: 48),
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
