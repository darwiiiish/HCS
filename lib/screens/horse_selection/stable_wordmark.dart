import '../../theme/app_fonts.dart';

import 'package:flutter/material.dart';

import '../../theme/app_colors.dart';

/// The house mark over the yard: an oversized, barely-lit "HCS" with the word
/// STABLE set across it, the way it is cut into the gate.
class StableWordmark extends StatelessWidget {
  const StableWordmark({super.key, required this.compact});

  final bool compact;

  @override
  Widget build(BuildContext context) {
    return IgnorePointer(
      child: Stack(
        alignment: Alignment.center,
        clipBehavior: Clip.none,
        children: [
          // Letter-spacing is painted after the last glyph too, so half of it
          // is given back on the left to keep the word optically centred.
          Padding(
            padding: const EdgeInsets.only(left: 5),
            child: Text(
              'HCS',
              style: TextStyle(
                fontFamily: AppFonts.serif,
                fontSize: compact ? 54 : 62,
                height: 1,
                fontWeight: FontWeight.w700,
                letterSpacing: 10,
                color: AppColors.primary.withValues(alpha: 0.2),
              ),
            ),
          ),
          Transform.translate(
            offset: const Offset(0, 9),
            child: Padding(
              padding: const EdgeInsets.only(left: 5.6),
              child: Text(
                'STABLE',
                style: TextStyle(
                  fontFamily: AppFonts.serif,
                  fontSize: 20,
                  height: 1,
                  fontWeight: FontWeight.w700,
                  letterSpacing: 6.4,
                  // As strong as the page allows: white on the dark one.
                  color: AppColors.isDark ? Colors.white : AppColors.onSurface,
                  shadows: [
                    Shadow(color: AppColors.shadow(0x99 / 255), blurRadius: 12),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
