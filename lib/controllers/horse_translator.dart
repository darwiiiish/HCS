import 'dart:async';

import 'package:flutter/foundation.dart';

/// What the translator box on the selection card is saying, and when it
/// changes: the line showing now, the lines queued up behind it on timers,
/// and everything shown for the horse at the front so far.
///
/// It only keeps time and text. Which lines are said, and on which beat, is
/// the screen's call; see [HorseDialogue] for the lines themselves.
class HorseTranslator extends ChangeNotifier {
  String? _line;
  final List<String> _history = [];
  final List<Timer> _timers = [];
  bool _disposed = false;

  /// The line in the box now, or null when it has nothing to say.
  String? get line => _line;

  /// Everything the box has shown for the horse currently at the front,
  /// newest first — tapping the box opens this as a log.
  List<String> get history => List<String>.unmodifiable(_history);

  /// Puts [line] in the box, straight away if [after] is zero or on a timer
  /// if the box should pick it up later, on the beat of a second neigh
  /// mid-clip. Either way it also joins [history].
  void say(String line, {Duration after = Duration.zero}) {
    if (after == Duration.zero) {
      _show(line);
      return;
    }
    _timers.add(Timer(after, () => _show(line)));
  }

  /// Empties the box after [after], once the sound it was captioning has had
  /// time to finish.
  void hushAfter(Duration after) {
    _timers.add(
      Timer(after, () {
        if (_disposed) return;
        _line = null;
        notifyListeners();
      }),
    );
  }

  /// Empties the box now, if it has anything in it.
  void hush() {
    if (_line == null || _disposed) return;
    _line = null;
    notifyListeners();
  }

  /// Cancels whatever is still pending from the last thing the horse said, so
  /// a new sound's lines don't collide with the old one's clear timer.
  void cancelPending() {
    for (final timer in _timers) {
      timer.cancel();
    }
    _timers.clear();
  }

  /// A new horse is a clean slate for the log — what the last one said
  /// doesn't belong under this one's name.
  void forgetHistory() => _history.clear();

  void _show(String line) {
    if (_disposed) return;
    _line = line;
    _history.insert(0, line);
    notifyListeners();
  }

  @override
  void dispose() {
    _disposed = true;
    cancelPending();
    super.dispose();
  }
}
