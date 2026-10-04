import 'package:flutter/material.dart';

import '../../theme/app_colors.dart';

/// The round chrome of the screen. The plain form sits on the page, in the top
/// bar; the [CircleIconButton.glass] form sits over the render, where it has
/// to hold its shape against whatever is behind it, so it is smaller and
/// more nearly opaque.
///
/// It does not frost what it covers. A backdrop blur over the 3D view is
/// drawn afresh on every frame the yard renders, and the yard renders every
/// frame a horse moves: the blur was paying for a frosted rim a few pixels
/// wide.
class CircleIconButton extends StatelessWidget {
  const CircleIconButton({super.key, required this.icon, required this.onTap})
    : enabled = true,
      _glass = false;

  const CircleIconButton.glass({
    super.key,
    required this.icon,
    required this.onTap,
    this.enabled = true,
  }) : _glass = true;

  final IconData icon;
  final VoidCallback onTap;
  final bool enabled;
  final bool _glass;

  @override
  Widget build(BuildContext context) {
    final size = _glass ? 36.0 : 40.0;
    final button = Container(
      width: size,
      height: size,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        color: _glass
            ? AppColors.surface.withValues(alpha: 0.8)
            : AppColors.surfaceContainerLow.withValues(alpha: 0.6),
        shape: BoxShape.circle,
        border: Border.all(
          color: _glass
              ? Colors.white.withValues(alpha: 0.1)
              : AppColors.surfaceContainerHigh.withValues(alpha: 0.8),
        ),
      ),
      child: Icon(icon, size: _glass ? 18 : 19, color: AppColors.outline),
    );

    return AnimatedOpacity(
      duration: const Duration(milliseconds: 220),
      opacity: enabled ? 1 : 0.35,
      child: GestureDetector(
        onTap: enabled ? onTap : null,
        behavior: HitTestBehavior.opaque,
        child: button,
      ),
    );
  }
}
