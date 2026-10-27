import 'dart:async';

import 'package:flutter/services.dart';

/// Presses of the phone's volume buttons, as the Android activity sees them
/// (MainActivity.kt), before any view can take them: the stable yard's
/// webview, once touched, holds the key focus, and Flutter's own key events
/// never hear the press.
abstract final class VolumeKeys {
  static const _channel = MethodChannel('hcs/volume_keys');
  static final _presses = StreamController<void>.broadcast();
  static bool _listening = false;

  /// One event per press, up or down.
  static Stream<void> get presses {
    if (!_listening) {
      _listening = true;
      _channel.setMethodCallHandler((call) async {
        if (call.method == 'pressed') _presses.add(null);
      });
    }
    return _presses.stream;
  }
}
