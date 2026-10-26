import 'package:flutter/material.dart';

import '../../models/horse.dart';
import '../../services/app_tour.dart';
import '../../widgets/tour_target.dart';
import '../../theme/app_colors.dart';
import '../../l10n/labels.dart';
import '../../widgets/round_icon_button.dart';
import 'reports_text.dart';
import '../../widgets/support_badge.dart';

/// The member menu on the left, whose reports these are in the middle (the
/// horse from its stall camera and its name), and the calendar on the right.
class ReportsHeader extends StatelessWidget {
  const ReportsHeader({
    super.key,
    required this.horse,
    required this.onPickDate,
  });

  final Horse horse;
  final VoidCallback onPickDate;

  @override
  Widget build(BuildContext context) {
    // Trimmed by the buttons' inset, so their circles sit 16px in from the
    // edges and 8px down while their tap targets reach past that.
    const inset = RoundIconButton.inset;
    return Padding(
      padding: const EdgeInsets.fromLTRB(
        16 - inset,
        8 - inset,
        16 - inset,
        8 - inset,
      ),
      child: Row(
        children: [
          // With a red count of support's unread answers.
          SupportBadge(
            child: RoundIconButton(
              icon: Icons.menu,
              label: context.l10n.menu,
              onTap: () => Scaffold.of(context).openDrawer(),
            ),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                _StallPortrait(horse: horse, size: 36),
                const SizedBox(width: 10),
                Flexible(
                  child: Text(
                    horse.name,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: ReportsText.serif(20, weight: FontWeight.w600),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(width: 10),
          TourTarget(
            stop: TourStop.calendar,
            child: RoundIconButton(
              icon: Icons.calendar_today,
              label: context.l10n.openReportByDate,
              onTap: onPickDate,
            ),
          ),
        ],
      ),
    );
  }
}

/// The horse's initial in a circle: no picture of the horse is kept.
class _StallPortrait extends StatelessWidget {
  const _StallPortrait({required this.horse, required this.size});

  final Horse horse;
  final double size;

  @override
  Widget build(BuildContext context) {
    final name = horse.name.trim();
    return Container(
      width: size,
      height: size,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        color: AppColors.surfaceContainerHigh,
        shape: BoxShape.circle,
        boxShadow: [
          BoxShadow(color: AppColors.shadow(0x40 / 255), blurRadius: 2),
        ],
      ),
      child: Text(
        name.isEmpty ? '?' : name.characters.first.toUpperCase(),
        style: TextStyle(
          fontSize: size * 0.42,
          fontWeight: FontWeight.w700,
          color: AppColors.primary,
        ),
      ),
    );
  }
}
