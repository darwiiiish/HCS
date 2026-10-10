import 'package:flutter/material.dart';

import '../../theme/app_colors.dart';
import '../../widgets/tappable.dart';

/// The round chrome of the screen. The plain form sits on the page, in the top
/// bar; the [CircleIconButton.glass] form sits over the render, where it has
/// to hold its shape against whatever is behind it, so it is smaller and
/// more nearly opaque.
///
/// It does not frost what it covers. A backdrop blur over the 3D view is
/// drawn afresh on every frame the yard renders, and the yard renders every
/// frame a horse moves: the blur was paying for a frosted rim a few pixels
/// wide.
///
/// Either form is laid out in a [kMinTapTarget] box with the circle in its
/// middle, [inset] or [glassInset] in from each side.
class CircleIconButton extends StatelessWidget {
  const CircleIconButton({
    super.key,
    required this.icon,
    required this.label,
    required this.onTap,
  }) : enabled = true,
       _glass = false;

  const CircleIconButton.glass({
    super.key,
    required this.icon,
    required this.label,
    required this.onTap,
    this.enabled = true,
  }) : _glass = true;

  static const double _size = 40;
  static const double _glassSize = 36;

  /// How far the drawn circle sits inside the button's box on each side.
  static const double inset = (kMinTapTarget - _size) / 2;
  static const double glassInset = (kMinTapTarget - _glassSize) / 2;

  final IconData icon;

  /// What a screen reader calls it.
  final String label;
  final VoidCallback onTap;
  final bool enabled;
  final bool _glass;

  @override
  Widget build(BuildContext context) {
    final size = _glass ? _glassSize : _size;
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
      child: Tappable(
        label: label,
        onTap: enabled ? onTap : null,
        child: button,
      ),
    );
  }
}
