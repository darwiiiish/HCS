import 'package:flutter/material.dart';

import '../../theme/app_colors.dart';
import '../../theme/app_fonts.dart';

/// Where the horse in front sits among the member's horses, on the floor of
/// the stage: a dot each, with a gold bar for the one facing you. A string
/// too long for dots is counted instead ("3 / 14").
class StallIndicator extends StatelessWidget {
  const StallIndicator({
    super.key,
    required this.count,
    required this.selectedIndex,
  });

  /// The most horses shown as dots; more are counted.
  static const maxDots = 12;

  final int count;
  final int selectedIndex;

  @override
  Widget build(BuildContext context) {
    if (count > maxDots) {
      return Text(
        '${selectedIndex + 1} / $count',
        style: const TextStyle(
          fontFamily: AppFonts.sans,
          fontSize: 11,
          fontWeight: FontWeight.w700,
          letterSpacing: 1.6,
          color: AppColors.primary,
        ),
      );
    }
    return Row(
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        for (var i = 0; i < count; i++)
          AnimatedContainer(
            duration: const Duration(milliseconds: 260),
            curve: Curves.easeOutCubic,
            margin: const EdgeInsets.symmetric(horizontal: 3),
            width: i == selectedIndex ? 20 : 6,
            height: 6,
            decoration: BoxDecoration(
              color: i == selectedIndex
                  ? AppColors.primary
                  : AppColors.outline.withValues(alpha: 0.45),
              borderRadius: BorderRadius.circular(999),
            ),
          ),
      ],
    );
  }
}
