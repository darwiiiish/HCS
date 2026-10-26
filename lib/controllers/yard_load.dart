import 'dart:async';

import 'package:flutter/foundation.dart';

/// How far the 3D yard has got in loading, and when to give up on it.
///
/// The yard is a WebView render, and a phone may fail to draw it or stall part
/// way through. Neither leaves the member stuck: after [stallTimeout] without
/// progress, or on an error, the load is [failed] and the screen offers a
/// retry, which builds the viewer afresh ([attempt] is its new key).
class YardLoad extends ChangeNotifier {
  YardLoad() {
    _arm();
  }

  /// How long the yard may go without loading any further before it is given
  /// up on and the member offered a retry.
  static const Duration stallTimeout = Duration(seconds: 20);

  bool _ready = false;
  bool _failed = false;
  double _progress = 0;
  int _attempt = 0;
  Timer? _watchdog;
  bool _disposed = false;

  /// Whether the yard has loaded.
  bool get ready => _ready;

  /// Whether the yard failed to load, or stopped loading. Cleared by [retry].
  bool get failed => _failed;

  /// How much of the yard has loaded, 0 to 1.
  double get progress => _progress;

  /// Bumped to build the viewer afresh on a retry.
  int get attempt => _attempt;

  /// Whether the member can already step between horses: the yard is up, or
  /// it is not coming and the card goes on without it.
  bool get settled => _ready || _failed;

  /// The yard has finished loading.
  void loaded() {
    if (_disposed) return;
    _watchdog?.cancel();
    _ready = true;
    _failed = false;
    notifyListeners();
  }

  /// The yard errored or stalled. Nothing to give up on once it has loaded.
  void fail() {
    if (_disposed || _ready) return;
    _watchdog?.cancel();
    _failed = true;
    notifyListeners();
  }

  /// The yard has loaded as far as [value] (0 to 1): the wait for more starts
  /// over.
  void progressed(double value) {
    if (_disposed) return;
    _progress = value;
    notifyListeners();
    if (!_ready && !_failed) _arm();
  }

  /// Starts loading the yard once more.
  void retry() {
    _failed = false;
    _progress = 0;
    _attempt++;
    notifyListeners();
    _arm();
  }

  void _arm() {
    _watchdog?.cancel();
    _watchdog = Timer(stallTimeout, fail);
  }

  @override
  void dispose() {
    _disposed = true;
    _watchdog?.cancel();
    super.dispose();
  }
}
