import 'package:flutter/material.dart';

import '../../config/stall_camera.dart';
import '../../models/horse.dart';
import '../../services/app_tour.dart';
import '../../theme/app_colors.dart';
import '../../l10n/labels.dart';
import '../../widgets/round_icon_button.dart';
import 'reports_text.dart';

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
          RoundIconButton(
            icon: Icons.menu,
            label: context.l10n.menu,
            onTap: () => Scaffold.of(context).openDrawer(),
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

/// The horse's head, cut out of its stall-camera still.
///
/// tool/render_stall_cameras.py frames every bay the same way, with the
/// horse's face at [_face] in a 2:1 frame, so one crop fits all six.
class _StallPortrait extends StatelessWidget {
  const _StallPortrait({required this.horse, required this.size});

  final Horse horse;
  final double size;

  /// Where the face sits in the frame, as fractions of its width and height.
  static const _face = Offset(0.432, 0.46);

  /// How much of the frame's width the portrait shows.
  static const _window = 0.16;

  @override
  Widget build(BuildContext context) {
    final width = size / _window;
    final height = width / 2;
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        color: AppColors.surfaceContainerHigh,
        shape: BoxShape.circle,
        boxShadow: [
          BoxShadow(color: AppColors.shadow(0x40 / 255), blurRadius: 2),
        ],
      ),
      child: ClipOval(
        child: Stack(
          children: [
            Positioned(
              left: size / 2 - _face.dx * width,
              top: size / 2 - _face.dy * height,
              width: width,
              height: height,
              child: Image.asset(horse.liveFrame, fit: BoxFit.fill),
            ),
          ],
        ),
      ),
    );
  }
}
