import 'dart:async';

import 'package:flutter/widgets.dart';

import '../data/stable_update.dart';

/// For a screen that shows one thing read from the stable and keeps it up to
/// date: it reads [fetch] when it opens, and again whenever an update
/// arrives on [updates] that [isStale] says concerns it.
///
/// While the first read is out [liveValue] and [liveError] are both null.
/// A re-read that fails keeps the last good value on screen rather than
/// replacing it with an error; only a screen with nothing to show shows one.
mixin LiveRead<W extends StatefulWidget, T> on State<W> {
  T? _value;
  Object? _error;
  int _generation = 0;
  StreamSubscription<StableUpdate>? _subscription;

  T? get liveValue => _value;

  /// Why the first read failed; null once there is a value.
  Object? get liveError => _value == null ? _error : null;

  /// Why the latest re-read failed while [liveValue] stayed on screen, so
  /// the screen can say what it shows may be out of date; null once a read
  /// succeeds.
  Object? get liveRefreshError => _value == null ? null : _error;

  Future<T> fetch();

  Stream<StableUpdate> get updates;

  bool isStale(StableUpdate update);

  /// Called once with the first value read, e.g. to start an entrance.
  void onFirstValue() {}

  @override
  void initState() {
    super.initState();
    reread();
    _subscription = updates.where(isStale).listen((_) => reread());
  }

  @override
  void dispose() {
    _subscription?.cancel();
    super.dispose();
  }

  /// Shows [value] as if just read, e.g. what a write gave back. A read
  /// still out started before it, so its answer is dropped.
  void showLive(T value) {
    _generation++;
    setState(() {
      _value = value;
      _error = null;
    });
  }

  /// Reads again. Of overlapping reads only the latest is kept.
  Future<void> reread() async {
    final generation = ++_generation;
    try {
      final value = await fetch();
      if (!mounted || generation != _generation) return;
      final first = _value == null;
      setState(() {
        _value = value;
        _error = null;
      });
      if (first) onFirstValue();
    } catch (error) {
      if (!mounted || generation != _generation) return;
      setState(() => _error = error);
    }
  }
}
