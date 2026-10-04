/// How the horse at the front answers a tap.
enum HorseTapReaction {
  /// A snort and a toss of the head.
  nudge,

  /// Up on its hind legs with a neigh: the "that's it, I'm done" reaction.
  rearUp,
}

/// The rule for how a horse answers being tapped: nudge, nudge, rear.
///
/// A tap plays a nudge. Pushed too far, the horse rears instead: on a double
/// tap (the second tap within [doubleTapWithin] of the first, cutting the
/// nudge that one started) or on the tap after [nudgesBeforeRearUp] nudges in
/// a row. Either way the count starts again, so taps go nudge, nudge, rear,
/// nudge, nudge, rear. Taps while it is up on its hind legs are ignored.
///
/// Nothing here plays anything; it only says what a tap at a given moment
/// should be, so the rule can be reasoned about apart from the stage and the
/// speakers.
class HorseTapStreak {
  HorseTapStreak({
    this.doubleTapWithin = const Duration(milliseconds: 400),
    this.nudgesBeforeRearUp = 2,
    this.rearUpLength = const Duration(seconds: 2),
  });

  /// Two taps on the horse closer together than this are a double tap, and
  /// the horse rears rather than nudging a second time.
  final Duration doubleTapWithin;

  /// Nudges in a row after which the next tap has the horse rear instead.
  final int nudgesBeforeRearUp;

  /// Length of the Rear_Up clip (48 frames at 24fps). Taps inside it are
  /// ignored, so a rear is never cut off mid-air by the nudge it would start.
  final Duration rearUpLength;

  int _nudgesInARow = 0;
  DateTime? _lastTap;
  DateTime? _rearingUntil;

  /// Records a tap at [now] and says how the horse answers it, or null if it
  /// is still rearing and the tap is ignored.
  HorseTapReaction? tap(DateTime now) {
    final rearingUntil = _rearingUntil;
    if (rearingUntil != null && now.isBefore(rearingUntil)) return null;
    final lastTap = _lastTap;
    final doubleTap =
        lastTap != null && now.difference(lastTap) < doubleTapWithin;
    _lastTap = now;
    if (doubleTap || _nudgesInARow >= nudgesBeforeRearUp) {
      reset();
      _rearingUntil = now.add(rearUpLength);
      return HorseTapReaction.rearUp;
    }
    _nudgesInARow++;
    return HorseTapReaction.nudge;
  }

  /// Forgets the taps so far, so the next one is a nudge.
  void reset() {
    _nudgesInARow = 0;
    _lastTap = null;
    _rearingUntil = null;
  }
}
