import 'package:flutter/material.dart';
import 'package:video_player/video_player.dart';

import '../../models/camera_stream.dart';

/// Plays a stall camera's live feed, muted, filling its box, and says when
/// it is live ([onLive]) so the badge over it can say so too.
///
/// Until the first frame arrives, and whenever the feed is lost, it shows
/// nothing, so whatever is laid under it (the camera's still) shows through.
/// A failed feed is reported once through [onFailed], typically to fetch a
/// fresh ticket; a new [stream] starts it over.
class StreamVideo extends StatefulWidget {
  const StreamVideo({
    super.key,
    required this.stream,
    this.fit = BoxFit.cover,
    this.onLive,
    this.onFailed,
  });

  final CameraStream stream;
  final BoxFit fit;
  final ValueChanged<bool>? onLive;
  final VoidCallback? onFailed;

  @override
  State<StreamVideo> createState() => _StreamVideoState();
}

class _StreamVideoState extends State<StreamVideo> {
  VideoPlayerController? _controller;
  bool _live = false;
  bool _failed = false;

  @override
  void initState() {
    super.initState();
    _start();
  }

  @override
  void didUpdateWidget(StreamVideo oldWidget) {
    super.didUpdateWidget(oldWidget);
    final changed =
        oldWidget.stream.url != widget.stream.url ||
        oldWidget.stream.token != widget.stream.token;
    if (changed) {
      _stop();
      _start();
    }
  }

  @override
  void dispose() {
    _stop();
    super.dispose();
  }

  Future<void> _start() async {
    _failed = false;
    final controller = VideoPlayerController.networkUrl(
      widget.stream.url,
      formatHint: VideoFormat.hls,
      httpHeaders: widget.stream.headers,
      videoPlayerOptions: VideoPlayerOptions(mixWithOthers: true),
    );
    _controller = controller;
    controller.addListener(_onChange);
    try {
      await controller.initialize();
      if (!mounted || _controller != controller) return;
      await controller.setVolume(0);
      await controller.play();
    } catch (_) {
      _fail(controller);
    }
  }

  void _stop() {
    final controller = _controller;
    _controller = null;
    controller?.removeListener(_onChange);
    controller?.dispose();
    _setLive(false);
  }

  void _onChange() {
    final controller = _controller;
    if (controller == null) return;
    final value = controller.value;
    if (value.hasError) {
      _fail(controller);
    } else {
      _setLive(value.isInitialized && value.isPlaying);
    }
  }

  void _fail(VideoPlayerController controller) {
    if (_failed || _controller != controller) return;
    _failed = true;
    _setLive(false);
    widget.onFailed?.call();
  }

  void _setLive(bool live) {
    if (live == _live) return;
    _live = live;
    widget.onLive?.call(live);
    if (mounted) setState(() {});
  }

  @override
  Widget build(BuildContext context) {
    final controller = _controller;
    if (controller == null || !_live) return const SizedBox.shrink();
    final size = controller.value.size;
    return ClipRect(
      child: FittedBox(
        fit: widget.fit,
        child: SizedBox(
          width: size.width,
          height: size.height,
          child: VideoPlayer(controller),
        ),
      ),
    );
  }
}
