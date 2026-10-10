import 'package:flutter/widgets.dart';

/// Whether the phone asks for as little motion as possible (Android's
/// "Remove animations", iOS's "Reduce Motion"). Decorative movement — an
/// entrance, a drift, a pulse — is skipped when it does.
bool reduceMotion(BuildContext context) =>
    MediaQuery.maybeDisableAnimationsOf(context) ?? false;

extension MotionAwareController on AnimationController {
  /// Plays an entrance from the start, or, when [context] asks for reduced
  /// motion, puts it straight at its end.
  void enter(BuildContext context) {
    if (reduceMotion(context)) {
      value = upperBound;
    } else {
      forward(from: lowerBound);
    }
  }

  /// Runs a decorative loop back and forth, unless [context] asks for
  /// reduced motion, in which case it holds still.
  void loop(BuildContext context) {
    if (reduceMotion(context)) {
      stop();
    } else if (!isAnimating) {
      repeat(reverse: true);
    }
  }
}
