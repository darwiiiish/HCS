// Where the stage script's horse taps reach Dart on the web. In the phone's
// webview they arrive through a flutter_inappwebview handler instead; see
// StableViewer.
export 'horse_tap_bridge_stub.dart'
    if (dart.library.js_interop) 'horse_tap_bridge_web.dart';
