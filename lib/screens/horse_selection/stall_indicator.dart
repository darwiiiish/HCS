import 'package:flutter/material.dart';

import '../../models/horse.dart';
import '../../theme/app_colors.dart';

/// Six marks for six bays, sitting on the floor of the stage: a dot each, a
/// gold bar under whichever is facing you, and a hollow one where the bay is
/// empty.
class StallIndicator extends StatelessWidget {
  const StallIndicator({
    super.key,
    required this.stalls,
    required this.selectedIndex,
  });

  final List<Stall> stalls;
  final int selectedIndex;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        for (final stall in stalls)
          AnimatedContainer(
            duration: const Duration(milliseconds: 260),
            curve: Curves.easeOutCubic,
            margin: const EdgeInsets.symmetric(horizontal: 3),
            width: stall.index == selectedIndex ? 20 : 6,
            height: 6,
            decoration: BoxDecoration(
              color: stall.index == selectedIndex
                  ? AppColors.primary
                  : stall.isVacant
                  ? Colors.transparent
                  : AppColors.outline.withValues(alpha: 0.45),
              border: stall.isVacant && stall.index != selectedIndex
                  ? Border.all(color: AppColors.outline.withValues(alpha: 0.4))
                  : null,
              borderRadius: BorderRadius.circular(999),
            ),
          ),
      ],
    );
  }
}
