import 'package:flutter/material.dart';

import '../../l10n/labels.dart';
import '../../widgets/tour_target.dart';
import 'circle_icon_button.dart';
import 'stable_tips.dart';
import 'stall_indicator.dart';
import 'yard_backdrop.dart';

/// The stage: the 3D [viewer] with the sky behind it, the chevrons and dots
/// that step between horses on top of it, and its loading, failure and
/// first-run tips overlays.
///
/// No gesture detector wraps this: drags on the stage belong to the viewer,
/// which orbits the camera with them. Bays are stepped with the chevrons.
class YardStageView extends StatelessWidget {
  const YardStageView({
    super.key,
    required this.viewer,
    required this.daylight,
    required this.compact,
    required this.horseCount,
    required this.horseIndex,
    required this.modelReady,
    required this.modelFailed,
    required this.loadProgress,
    required this.showTips,
    required this.onStep,
    required this.onPickHorse,
    required this.onRetry,
    required this.onDismissTips,
  });

  /// The 3D yard.
  final Widget viewer;

  /// How far along the fade to day the Flutter half of the yard is.
  final Animation<double> daylight;
  final bool compact;
  final int horseCount;
  final int horseIndex;
  final bool modelReady;
  final bool modelFailed;
  final double loadProgress;

  /// Whether the first-run tips are over the stage.
  final bool showTips;

  /// Steps to the next horse (1) or the one before (-1).
  final void Function(int delta) onStep;

  /// Opens the list of every horse.
  final VoidCallback onPickHorse;
  final VoidCallback onRetry;
  final VoidCallback onDismissTips;

  @override
  Widget build(BuildContext context) {
    final count = horseCount;
    return Stack(
      children: [
        const Positioned.fill(child: NightSky()),
        Positioned.fill(child: DaySky(daylight: daylight)),
        Positioned.fill(child: viewer),
        // Presses the corners of the render into the page colour so the yard
        // reads as seen through a lens rather than pasted into a rectangle.
        const Positioned.fill(child: IgnorePointer(child: StageVignette())),
        // Under the chevrons and the dots, which still work without the yard.
        if (modelFailed)
          Positioned.fill(child: StableLoadFailed(onRetry: onRetry)),
        // One horse has nothing to step to.
        if (count > 1) ...[
          Align(
            alignment: AlignmentDirectional.centerStart,
            child: Padding(
              padding: const EdgeInsetsDirectional.only(
                start: 12 - CircleIconButton.glassInset,
              ),
              child: CircleIconButton.glass(
                // Mirrors itself in Arabic and Hebrew, pointing out to the
                // start of the line there too.
                icon: Icons.chevron_left,
                label: context.l10n.previousHorse,
                enabled: modelReady || modelFailed,
                onTap: () => onStep(-1),
              ),
            ),
          ),
          Align(
            alignment: AlignmentDirectional.centerEnd,
            child: Padding(
              padding: const EdgeInsetsDirectional.only(
                end: 12 - CircleIconButton.glassInset,
              ),
              child: CircleIconButton.glass(
                icon: Icons.chevron_right,
                label: context.l10n.nextHorse,
                enabled: modelReady || modelFailed,
                onTap: () => onStep(1),
              ),
            ),
          ),
        ],
        if (count > 0)
          Align(
            alignment: Alignment.bottomCenter,
            child: Padding(
              // A tappable indicator is a tap target tall, which already lifts
              // its dots off the floor.
              padding: EdgeInsets.only(
                bottom: count > 1 ? (compact ? 0 : 4) : (compact ? 10 : 16),
              ),
              child: StallIndicator(
                count: count,
                selectedIndex: horseIndex,
                onTap: count > 1 ? onPickHorse : null,
              ),
            ),
          ),
        if (!modelReady && !modelFailed)
          Positioned.fill(child: StableLoading(progress: loadProgress)),
        if (showTips && !(TourScope.maybeOf(context)?.running ?? false))
          Align(
            alignment: Alignment.topCenter,
            child: Padding(
              padding: const EdgeInsets.only(top: 8),
              child: StableTips(
                canChangeHorse: count > 1,
                onDismiss: onDismissTips,
              ),
            ),
          ),
      ],
    );
  }
}
