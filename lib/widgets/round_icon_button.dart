import 'package:flutter/material.dart';

import '../theme/app_colors.dart';

/// The round chrome of the dashboard, its sheets and the reports: an icon in
/// a dark 40px circle, read out to screen readers as [label].
class RoundIconButton extends StatelessWidget {
  const RoundIconButton({
    super.key,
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
      child: GestureDetector(
        onTap: onTap,
        behavior: HitTestBehavior.opaque,
        child: Container(
          width: 40,
          height: 40,
          alignment: Alignment.center,
          decoration: BoxDecoration(
            color: AppColors.surfaceContainerLow.withValues(alpha: 0.8),
            shape: BoxShape.circle,
            border: Border.all(
              color: AppColors.surfaceContainerHigh.withValues(alpha: 0.9),
            ),
          ),
          child: Icon(icon, size: 20, color: AppColors.onSurfaceVariant),
        ),
      ),
    );
  }
}
