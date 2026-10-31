import 'package:flutter/foundation.dart';
import 'package:video_player/video_player.dart';

import '../models/camera_stream.dart';

/// Where a [CameraPlayer] is.
enum CameraPlayerState {
  /// Not playing, and not trying to (the screen is hidden).
  stopped,

  /// Asking the relay for the feed; the still shows meanwhile.
  connecting,

  /// Showing the camera as it is now.
  live,

  /// The feed could not be played or was lost.
  offline,
}

/// One stall camera's live feed, played once however many places show it:
/// the dashboard's feed and its full-screen view share the same player, so
/// the phone decodes and downloads the camera once.
///
/// A live feed is never paused and resumed, because resuming would play on
/// from where it stopped, behind live, and stay behind. [stop] lets the feed
/// go; [start] joins it again at the live edge.
class CameraPlayer extends ChangeNotifier {
  CameraPlayer(this._stream, {this.onFailed});

  CameraStream _stream;

  /// Called when the feed fails, e.g. to fetch a fresh ticket.
  final VoidCallback? onFailed;

  VideoPlayerController? _controller;
  CameraPlayerState _state = CameraPlayerState.stopped;
  bool _disposed = false;

  CameraStream get stream => _stream;

  CameraPlayerState get state => _state;

  /// The video to draw; null until the feed is [CameraPlayerState.live].
  VideoPlayerController? get controller =>
      _state == CameraPlayerState.live ? _controller : null;

  /// Plays [stream]'s camera from its live edge. Does nothing if it is
  /// already playing or on its way.
  Future<void> start() async {
    if (_disposed || _controller != null) return;
    // A browser's video element sends no headers, and an iPhone's player
    // drops the Authorization header when it follows the redirect the relay
    // answers a new viewer with, so on both the ticket rides in the address
    // instead, which the redirect keeps.
    final inAddress = kIsWeb || defaultTargetPlatform == TargetPlatform.iOS;
    final controller = VideoPlayerController.networkUrl(
      inAddress ? _stream.urlWithToken : _stream.url,
      formatHint: VideoFormat.hls,
      httpHeaders: inAddress ? const {} : _stream.headers,
      videoPlayerOptions: VideoPlayerOptions(mixWithOthers: true),
    );
    _controller = controller;
    _set(CameraPlayerState.connecting);
    controller.addListener(_onChange);
    try {
      await controller.initialize();
      if (_controller != controller) return;
      await controller.setVolume(0);
      await controller.play();
    } catch (_) {
      _fail(controller);
    }
  }

  /// Lets the feed go: no decoding, no downloading.
  void stop() {
    final controller = _controller;
    _controller = null;
    controller?.removeListener(_onChange);
    controller?.dispose();
    if (!_disposed) _set(CameraPlayerState.stopped);
  }

  /// Switches to [stream]. The same camera with a fresh ticket carries on
  /// playing (the relay only checks the ticket when a viewer joins); another
  /// camera, or a feed that had failed, starts over.
  void replace(CameraStream stream) {
    final sameCamera = stream.cameraId == _stream.cameraId;
    _stream = stream;
    if (sameCamera && _state != CameraPlayerState.offline) return;
    final wasRunning = _state != CameraPlayerState.stopped;
    stop();
    if (wasRunning) start();
  }

  void _onChange() {
    final controller = _controller;
    if (controller == null) return;
    final value = controller.value;
    if (value.hasError) {
      _fail(controller);
    } else if (value.isInitialized && value.isPlaying) {
      _set(CameraPlayerState.live);
    }
  }

  void _fail(VideoPlayerController controller) {
    if (_controller != controller) return;
    _controller = null;
    controller.removeListener(_onChange);
    controller.dispose();
    _set(CameraPlayerState.offline);
    onFailed?.call();
  }

  void _set(CameraPlayerState state) {
    if (_state == state || _disposed) return;
    _state = state;
    notifyListeners();
  }

  @override
  void dispose() {
    stop();
    _disposed = true;
    super.dispose();
  }
}
