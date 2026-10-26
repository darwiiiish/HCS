import 'package:flutter/material.dart';

import '../../l10n/labels.dart';
import '../../models/horse_tap_streak.dart';
import '../../theme/app_colors.dart';
import '../../theme/app_fonts.dart';
import '../motion.dart';

/// The two ways to tap the horse the stage has the member make, as numbered
/// steps: tap once for a nudge, then twice quickly for a rear-up. The step
/// to do next is lit; each is ticked off as the horse answers it, and a well
/// done follows once it has answered both.
class TourTapPractice extends StatelessWidget {
  const TourTapPractice({super.key, required this.practised});

  final Set<HorseTapReaction> practised;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final once = practised.contains(HorseTapReaction.nudge);
    final twice = practised.contains(HorseTapReaction.rearUp);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        TourPracticeStep(
          key: const ValueKey('tour-practice-once'),
          number: 1,
          taps: 1,
          title: l.tourTapOnce,
          result: l.tourTapOnceResult,
          done: once,
          current: !once,
        ),
        const SizedBox(height: 8),
        TourPracticeStep(
          key: const ValueKey('tour-practice-twice'),
          number: 2,
          taps: 2,
          title: l.tourTapTwice,
          result: l.tourTapTwiceResult,
          done: twice,
          current: once && !twice,
        ),
        if (once && twice) ...[
          const SizedBox(height: 10),
          Semantics(
            liveRegion: true,
            child: Text(
              l.tourPracticeDone,
              style: TextStyle(
                fontFamily: AppFonts.sans,
                fontSize: 13,
                fontWeight: FontWeight.w700,
                color: AppColors.primary,
              ),
            ),
          ),
        ],
      ],
    );
  }
}

/// One way of tapping the horse: its number (a tick once done), what to do,
/// with as many fingers as taps, and what the horse does in answer.
class TourPracticeStep extends StatelessWidget {
  const TourPracticeStep({
    super.key,
    required this.number,
    required this.taps,
    required this.title,
    required this.result,
    required this.done,
    required this.current,
  });

  final int number;
  final int taps;
  final String title;
  final String result;
  final bool done;

  /// Whether this is the step to do next, lit for the member.
  final bool current;

  @override
  Widget build(BuildContext context) {
    final duration = reduceMotion(context)
        ? Duration.zero
        : const Duration(milliseconds: 240);
    final lit = done || current;
    return Semantics(
      checked: done,
      child: AnimatedContainer(
        duration: duration,
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
        decoration: BoxDecoration(
          color: current
              ? AppColors.primary.withValues(alpha: 0.12)
              : AppColors.surfaceContainer,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(
            width: current ? 1.5 : 1,
            color: current
                ? AppColors.primary
                : done
                ? AppColors.primary.withValues(alpha: 0.4)
                : AppColors.surfaceContainerHigh,
          ),
        ),
        child: Row(
          children: [
            AnimatedSwitcher(
              duration: duration,
              transitionBuilder: (child, animation) =>
                  ScaleTransition(scale: animation, child: child),
              child: done
                  ? Icon(
                      Icons.check_circle,
                      key: const ValueKey(true),
                      size: 28,
                      color: AppColors.action,
                    )
                  : Container(
                      key: const ValueKey(false),
                      width: 28,
                      height: 28,
                      alignment: Alignment.center,
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        color: current
                            ? AppColors.action
                            : AppColors.surfaceContainerHigh,
                      ),
                      child: Text(
                        '$number',
                        style: TextStyle(
                          fontFamily: AppFonts.sans,
                          fontSize: 14,
                          fontWeight: FontWeight.w800,
                          color: current
                              ? AppColors.onAction
                              : AppColors.onSurfaceVariant,
                        ),
                      ),
                    ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    title,
                    style: TextStyle(
                      fontFamily: AppFonts.sans,
                      fontSize: 14,
                      height: 18 / 14,
                      fontWeight: FontWeight.w700,
                      color: lit
                          ? AppColors.onSurface
                          : AppColors.onSurfaceVariant,
                    ),
                  ),
                  Text(
                    result,
                    style: TextStyle(
                      fontFamily: AppFonts.sans,
                      fontSize: 12,
                      height: 16 / 12,
                      color: AppColors.onSurfaceVariant,
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(width: 6),
            // As many fingers as taps.
            for (var i = 0; i < taps; i++)
              Icon(
                Icons.touch_app,
                size: 18,
                color: lit
                    ? AppColors.action
                    : AppColors.onSurfaceVariant.withValues(alpha: 0.6),
              ),
          ],
        ),
      ),
    );
  }
}

/// A finger pressing on the middle of its box, once or ([twice]) twice in
/// quick succession, each press sending out a ripple in [ring], over and
/// over in time with [animation]. A double is marked 2× as well, so it reads
/// as two taps at a glance. Still, with no ripples, when motion is reduced.
class TourTapHint extends StatelessWidget {
  const TourTapHint({
    super.key,
    required this.animation,
    required this.twice,
    required this.ring,
  });

  /// The side of the square the hint is drawn in.
  static const double box = 120;

  final Animation<double> animation;
  final bool twice;
  final Color ring;

  /// Where in each round of [animation] the finger comes down.
  List<double> get _presses => twice ? const [0.12, 0.3] : const [0.12];

  /// How far down the finger is at [t]: 0 up, 1 pressed.
  double _down(double t) {
    var down = 0.0;
    for (final at in _presses) {
      final d = 1 - (t - at).abs() / 0.07;
      if (d > down) down = d;
    }
    return down;
  }

  @override
  Widget build(BuildContext context) {
    const finger = 52.0;
    return AnimatedBuilder(
      animation: animation,
      builder: (context, _) {
        final t = animation.value;
        final down = _down(t);
        return Stack(
          clipBehavior: Clip.none,
          children: [
            Positioned.fill(
              child: CustomPaint(
                painter: TourRipplePainter(t: t, presses: _presses, ring: ring),
              ),
            ),
            // The fingertip on the middle of the box.
            Positioned(
              left: box / 2 - finger * 0.42,
              top: box / 2 - finger * 0.1 + 6 * down,
              child: Transform.scale(
                scale: 1 - 0.12 * down,
                child: const Icon(
                  Icons.touch_app,
                  size: finger,
                  color: Colors.white,
                  shadows: [Shadow(color: Color(0xCC000000), blurRadius: 12)],
                ),
              ),
            ),
            if (twice)
              Positioned(
                left: box / 2 + 22,
                top: box / 2 + 4,
                child: Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 7,
                    vertical: 2,
                  ),
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(10),
                    color: AppColors.action,
                    boxShadow: const [
                      BoxShadow(color: Color(0x88000000), blurRadius: 8),
                    ],
                  ),
                  child: Text(
                    '2×',
                    textDirection: TextDirection.ltr,
                    style: TextStyle(
                      fontFamily: AppFonts.sans,
                      fontSize: 13,
                      fontWeight: FontWeight.w800,
                      color: AppColors.onAction,
                    ),
                  ),
                ),
              ),
          ],
        );
      },
    );
  }
}

/// The ripples of [TourTapHint]'s presses, each spreading out from the middle
/// and fading as it goes.
class TourRipplePainter extends CustomPainter {
  TourRipplePainter({
    required this.t,
    required this.presses,
    required this.ring,
  });

  final double t;
  final List<double> presses;
  final Color ring;

  /// How much of a round a ripple takes to spread out and fade.
  static const _spread = 0.4;

  @override
  void paint(Canvas canvas, Size size) {
    final centre = size.center(Offset.zero);
    for (final at in presses) {
      final r = (t - at) / _spread;
      if (r < 0 || r > 1) continue;
      canvas.drawCircle(
        centre,
        8 + 44 * r,
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = 3 * (1 - r) + 1
          ..color = ring.withValues(alpha: 0.95 * (1 - r)),
      );
    }
  }

  @override
  bool shouldRepaint(TourRipplePainter old) =>
      old.t != t || old.ring != ring || old.presses != presses;
}
