package com.hcs.hcs_app

import android.view.KeyEvent
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

class MainActivity : FlutterActivity() {
    /// Tells the app of each press of a volume button (see volume_keys.dart).
    private var volumeKeys: MethodChannel? = null

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        volumeKeys = MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "hcs/volume_keys")
    }

    /// Seen here, before any view: once the stable yard's webview has been
    /// touched it holds the key focus, and the press would never reach
    /// Flutter's own key events. Passed on unchanged, so the phone's volume
    /// still changes.
    override fun dispatchKeyEvent(event: KeyEvent): Boolean {
        if (event.action == KeyEvent.ACTION_DOWN && event.repeatCount == 0) {
            when (event.keyCode) {
                KeyEvent.KEYCODE_VOLUME_UP -> volumeKeys?.invokeMethod("pressed", "up")
                KeyEvent.KEYCODE_VOLUME_DOWN -> volumeKeys?.invokeMethod("pressed", "down")
            }
        }
        return super.dispatchKeyEvent(event)
    }
}
