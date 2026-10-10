import 'package:flutter/material.dart';

import '../theme/app_colors.dart';
import 'tappable.dart';

/// The round chrome of the dashboard, its sheets and the reports: an icon in
/// a dark 40px circle, read out to screen readers as [label].
///
/// It is laid out in a [kMinTapTarget] box, 4px wider than the circle on each
/// side, so it is easy to hit; screens place it with that in mind.
class RoundIconButton extends StatelessWidget {
  const RoundIconButton({
    super.key,
    required this.icon,
    required this.label,
    required this.onTap,
    this.palette,
  });

  /// How far the drawn circle sits inside the button's box on each side.
  static const double inset = (kMinTapTarget - 40) / 2;

  final IconData icon;
  final String label;
  final VoidCallback onTap;

  /// The palette to draw it in; the app's own when null. Over camera
  /// footage, which is dark in either theme, that is [AppPalette.dark].
  final AppPalette? palette;

  @override
  Widget build(BuildContext context) {
    final colors = palette ?? AppColors.palette;
    return Tappable(
      label: label,
      onTap: onTap,
      child: Container(
        width: 40,
        height: 40,
        alignment: Alignment.center,
        decoration: BoxDecoration(
          color: colors.surfaceContainerLow.withValues(alpha: 0.8),
          shape: BoxShape.circle,
          border: Border.all(
            color: colors.surfaceContainerHigh.withValues(alpha: 0.9),
          ),
        ),
        child: Icon(icon, size: 20, color: colors.onSurfaceVariant),
      ),
    );
  }
}
