import 'package:flutter/material.dart';

import '../../config/stall_camera.dart';
import '../../models/horse.dart';
import '../../theme/app_colors.dart';
import '../../widgets/round_icon_button.dart';
import 'reports_text.dart';

/// The member menu on the left, whose reports these are in the middle (the
/// horse from its stall camera and its name), and the calendar on the right.
class ReportsHeader extends StatelessWidget {
  const ReportsHeader({
    super.key,
    required this.stall,
    required this.name,
    required this.onPickDate,
  });

  final Stall stall;
  final String name;
  final VoidCallback onPickDate;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 8),
      child: Row(
        children: [
          RoundIconButton(
            icon: Icons.menu,
            label: 'Menu',
            onTap: () => Scaffold.of(context).openDrawer(),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                _StallPortrait(stall: stall, size: 36),
                const SizedBox(width: 10),
                Flexible(
                  child: Text(
                    name,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: ReportsText.serif(20, weight: FontWeight.w600),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(width: 10),
          RoundIconButton(
            icon: Icons.calendar_today,
            label: 'Open a report by date',
            onTap: onPickDate,
          ),
        ],
      ),
    );
  }
}

/// The horse's head, cut out of its bay's stall-camera still.
///
/// tool/render_stall_cameras.py frames every bay the same way, with the
/// horse's face at [_face] in a 2:1 frame, so one crop fits all six.
class _StallPortrait extends StatelessWidget {
  const _StallPortrait({required this.stall, required this.size});

  final Stall stall;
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
      decoration: const BoxDecoration(
        color: AppColors.surfaceContainerHigh,
        shape: BoxShape.circle,
        boxShadow: [BoxShadow(color: Color(0x40000000), blurRadius: 2)],
      ),
      child: ClipOval(
        child: Stack(
          children: [
            Positioned(
              left: size / 2 - _face.dx * width,
              top: size / 2 - _face.dy * height,
              width: width,
              height: height,
              child: Image.asset(stall.liveFrame, fit: BoxFit.fill),
            ),
          ],
        ),
      ),
    );
  }
}
