import 'package:flutter/material.dart';
import 'package:video_player/video_player.dart';

import '../../l10n/labels.dart';
import '../../theme/app_fonts.dart';
import '../load_states.dart';

/// A recording the stall camera made, full screen: the visit of a person to
/// the horse's stall. Plays from the start, with play/pause and a scrubber.
/// Also a video the member sent support, played with its sound ([muted]
/// false); the stall camera's have none worth hearing.
class RecordingViewer extends StatefulWidget {
  const RecordingViewer({
    super.key,
    required this.url,
    required this.title,
    this.muted = true,
  });

  final Uri url;
  final String title;
  final bool muted;

  static Route<void> route({
    required Uri url,
    required String title,
    bool muted = true,
  }) => MaterialPageRoute(
    fullscreenDialog: true,
    builder: (_) => RecordingViewer(url: url, title: title, muted: muted),
  );

  @override
  State<RecordingViewer> createState() => _RecordingViewerState();
}

class _RecordingViewerState extends State<RecordingViewer> {
  late final VideoPlayerController _controller =
      VideoPlayerController.networkUrl(widget.url);
  Object? _error;

  @override
  void initState() {
    super.initState();
    _controller
        .initialize()
        .then((_) {
          if (!mounted) return;
          setState(() {});
          _controller
            ..setVolume(widget.muted ? 0 : 1)
            ..play();
        })
        .catchError((Object error) {
          if (mounted) setState(() => _error = error);
        });
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final ready = _controller.value.isInitialized;
    return Scaffold(
      backgroundColor: Colors.black,
      appBar: AppBar(
        backgroundColor: Colors.black,
        foregroundColor: Colors.white,
        title: Text(
          widget.title,
          style: const TextStyle(fontFamily: AppFonts.sans, fontSize: 16),
        ),
      ),
      body: SafeArea(
        child: _error != null
            ? LoadFailureView(
                error: _error!,
                onRetry: () => Navigator.pop(context),
              )
            : !ready
            ? const LoadingView()
            : Column(
                children: [
                  Expanded(
                    child: Center(
                      child: AspectRatio(
                        aspectRatio: _controller.value.aspectRatio,
                        child: VideoPlayer(_controller),
                      ),
                    ),
                  ),
                  VideoProgressIndicator(_controller, allowScrubbing: true),
                  ValueListenableBuilder(
                    valueListenable: _controller,
                    builder: (context, value, _) => IconButton(
                      iconSize: 40,
                      color: Colors.white,
                      tooltip: value.isPlaying
                          ? context.l10n.pauseRecording
                          : context.l10n.playRecording,
                      icon: Icon(
                        value.isPlaying
                            ? Icons.pause_circle
                            : Icons.play_circle,
                      ),
                      onPressed: () => value.isPlaying
                          ? _controller.pause()
                          : _controller.play(),
                    ),
                  ),
                ],
              ),
      ),
    );
  }
}
