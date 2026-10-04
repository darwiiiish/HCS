import '../../theme/app_fonts.dart';

import 'package:flutter/material.dart';

import '../../theme/app_colors.dart';
import '../../theme/stable_look.dart';

/// The lighting of the yard: everything behind and around the transparent 3D
/// viewer. A lantern hanging over the bay in front, a cold wash at the top of
/// the frame and a vignette pressing in from the edges. It is the page, so it
/// is the same at every hour: only the yard inside the stage changes with the
/// time of day, see [DaySky].
class YardAtmosphere extends StatelessWidget {
  const YardAtmosphere({super.key});

  @override
  Widget build(BuildContext context) {
    return const IgnorePointer(
      child: Stack(
        fit: StackFit.expand,
        children: [
          DecoratedBox(
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topCenter,
                end: Alignment.bottomCenter,
                colors: [
                  AppColors.surfaceContainerLowest,
                  AppColors.surface,
                  AppColors.surfaceContainerLowest,
                ],
                stops: [0, 0.55, 1],
              ),
            ),
          ),
          // Lantern light falling into the middle of the yard.
          DecoratedBox(
            decoration: BoxDecoration(
              gradient: RadialGradient(
                center: Alignment(0, -0.35),
                radius: 0.95,
                colors: [Color(0x26ECBF84), Color(0x00ECBF84)],
              ),
            ),
          ),
          // Vignette, so the ring reads as sitting in a dark building.
          DecoratedBox(
            decoration: BoxDecoration(
              gradient: RadialGradient(
                center: Alignment(0, -0.1),
                radius: 1.1,
                colors: [Color(0x00110E0C), Color(0xB3110E0C)],
                stops: [0.55, 1],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// The daytime sky, behind the transparent viewer and inside the stage only,
/// so it shows through where the model has no wall: above the yard's walls.
/// The bar, the sheet and the page around the stage keep their own colours at
/// every hour. [daylight] is 0 at night, where this is invisible, and 1 by day.
class DaySky extends StatelessWidget {
  const DaySky({super.key, required this.daylight});

  final Animation<double> daylight;

  @override
  Widget build(BuildContext context) {
    return IgnorePointer(
      child: FadeTransition(
        opacity: daylight,
        child: const DecoratedBox(
          decoration: BoxDecoration(
            gradient: LinearGradient(
              begin: Alignment.topCenter,
              end: Alignment.bottomCenter,
              colors: [
                StableLook.skyTopDay,
                StableLook.skyMiddleDay,
                StableLook.skyBottomDay,
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// Draws the render down into the page: a light vignette on the corners and
/// a band of page colour along the top and bottom edges, so the stage has no
/// visible seam against the bar above it or the sheet below.
///
/// Kept light on purpose. It is painted over the render, so it darkens the
/// model itself rather than lighting it: a heavier one read as black shadow
/// across the back wall behind the stall, which the 3D lighting was not
/// casting. The bands are only as tall as the seams need.
class StageVignette extends StatelessWidget {
  const StageVignette({super.key});

  @override
  Widget build(BuildContext context) {
    return const Stack(
      fit: StackFit.expand,
      children: [
        DecoratedBox(
          decoration: BoxDecoration(
            gradient: RadialGradient(
              center: Alignment(0, -0.1),
              radius: 1.25,
              colors: [Color(0x00110E0C), Color(0x4D110E0C)],
              stops: [0.65, 1],
            ),
          ),
        ),
        Positioned(
          left: 0,
          right: 0,
          top: 0,
          height: 32,
          child: DecoratedBox(
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topCenter,
                end: Alignment.bottomCenter,
                colors: [Color(0xB3161311), Color(0x00161311)],
              ),
            ),
          ),
        ),
        Positioned(
          left: 0,
          right: 0,
          bottom: 0,
          height: 72,
          child: DecoratedBox(
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.bottomCenter,
                end: Alignment.topCenter,
                colors: [
                  AppColors.surface,
                  Color(0xCC161311),
                  Color(0x00161311),
                ],
                stops: [0, 0.55, 1],
              ),
            ),
          ),
        ),
      ],
    );
  }
}

/// Shown over the stage until the GLB has finished streaming in.
class StableLoading extends StatelessWidget {
  const StableLoading({super.key, required this.progress});

  final double progress;

  @override
  Widget build(BuildContext context) {
    return ColoredBox(
      color: AppColors.surface.withValues(alpha: 0.6),
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(
            Icons.door_sliding_outlined,
            size: 30,
            color: AppColors.primary.withValues(alpha: 0.7),
          ),
          const SizedBox(height: 16),
          Text(
            'PREPARING THE STABLE',
            style: TextStyle(
              fontFamily: AppFonts.sans,
              fontSize: 11,
              height: 14 / 11,
              fontWeight: FontWeight.w600,
              letterSpacing: 2.6,
              color: AppColors.onSurfaceVariant.withValues(alpha: 0.8),
            ),
          ),
          const SizedBox(height: 18),
          SizedBox(
            width: 148,
            child: ClipRRect(
              borderRadius: BorderRadius.circular(2),
              child: LinearProgressIndicator(
                value: progress <= 0 ? null : progress,
                minHeight: 2,
                backgroundColor: AppColors.surfaceContainerHigh,
                valueColor: const AlwaysStoppedAnimation(AppColors.primary),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
