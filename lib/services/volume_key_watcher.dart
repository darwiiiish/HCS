import 'dart:async';

import 'package:flutter/services.dart';

import 'volume_keys.dart';

/// Calls [onPress] for each press of the phone's volume buttons, whichever
/// way it is heard: as Flutter's key events have it, or, on Android, as the
/// activity reports it ([VolumeKeys]), as the yard's webview can keep it from
/// Flutter's. A press heard from both sources calls [onPress] twice, so the
/// listener has to be happy with that.
///
/// The press itself is never handled here, so it changes the volume as well.
class VolumeKeyWatcher {
  VolumeKeyWatcher({required this.onPress}) {
    HardwareKeyboard.instance.addHandler(_onKey);
    _presses = VolumeKeys.presses.listen((_) => onPress());
  }

  final void Function() onPress;
  late final StreamSubscription<void> _presses;

  static final _volumeKeys = {
    LogicalKeyboardKey.audioVolumeUp,
    LogicalKeyboardKey.audioVolumeDown,
  };

  bool _onKey(KeyEvent event) {
    if (event is KeyDownEvent && _volumeKeys.contains(event.logicalKey)) {
      onPress();
    }
    return false;
  }

  void dispose() {
    HardwareKeyboard.instance.removeHandler(_onKey);
    _presses.cancel();
  }
}
