import 'package:flutter/material.dart';

import '../../theme/app_colors.dart';
import '../../theme/type_face.dart';
import '../../l10n/labels.dart';
import '../../theme/app_fonts.dart';
import '../../widgets/tappable.dart';

/// Where the horse in front sits among the member's horses, on the floor of
/// the stage: a dot each, with a gold bar for the one facing you. A string
/// too long for dots is counted instead ("3 / 14").
///
/// With [onTap] it is a button: the dots sit in a pill with a list icon, and
/// a tap opens the list of every horse.
class StallIndicator extends StatelessWidget {
  const StallIndicator({
    super.key,
    required this.count,
    required this.selectedIndex,
    this.onTap,
  });

  /// The most horses shown as dots; more are counted.
  static const maxDots = 12;

  final int count;
  final int selectedIndex;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final onTap = this.onTap;
    if (onTap == null) return _marks();
    return Tappable(
      label: context.l10n.horseOfCount(selectedIndex + 1, count),
      onTap: onTap,
      child: Container(
        padding: const EdgeInsetsDirectional.fromSTEB(10, 6, 8, 6),
        decoration: BoxDecoration(
          color: AppColors.surface.withValues(alpha: 0.7),
          borderRadius: BorderRadius.circular(999),
          border: Border.all(color: Colors.white.withValues(alpha: 0.1)),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            _marks(),
            const SizedBox(width: 6),
            Icon(
              Icons.format_list_bulleted,
              size: 14,
              color: AppColors.outline,
            ),
          ],
        ),
      ),
    );
  }

  Widget _marks() {
    if (count > maxDots) {
      return Text(
        '${selectedIndex + 1} / $count',
        style: TextStyle(
          fontFamily: AppFonts.sans,
          fontSize: 11,
          fontWeight: FontWeight.w700,
          letterSpacing: tracking(1.6),
          color: AppColors.primary,
        ),
      );
    }
    return Row(
      mainAxisSize: MainAxisSize.min,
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
