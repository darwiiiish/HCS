import 'package:flutter/material.dart';

import '../../models/camera_stream.dart';
import '../../theme/app_colors.dart';
import '../../theme/telemetry_text.dart';
import '../round_icon_button.dart';
import 'camera_clock.dart';
import 'live_badge.dart';
import 'no_feed_badge.dart';
import 'stream_video.dart';

/// A recorded clip full screen, opened the way the dashboard's clip cards
/// open theirs; for the highlights on the daily report.
Route<void> recordedFootageRoute({
  required String frame,
  required String title,
  required String detail,
}) => FootageViewer.route(
  frame: frame,
  title: title,
  detail: detail,
  live: false,
);

/// A camera full screen, pinch to look closer: the live feed, or a recorded
/// clip. The live one plays [stream] over [frame], the stall's still, which
/// shows while it connects and stands in when the stall has no camera.
/// Recorded clips are not kept yet, so a clip opens on its frame rather than
/// pretending to play.
class FootageViewer extends StatefulWidget {
  const FootageViewer({
    super.key,
    required this.frame,
    required this.title,
    required this.detail,
    required this.live,
    this.stream,
    this.clock = DateTime.now,
  });

  final String frame;
  final String title;
  final String detail;
  final bool live;

  /// The camera's live feed, for a [live] viewer; null when there is none.
  final CameraStream? stream;
  final DateTime Function() clock;

  static Route<void> route({
    required String frame,
    required String title,
    required String detail,
    required bool live,
    CameraStream? stream,
    DateTime Function() clock = DateTime.now,
  }) {
    return PageRouteBuilder<void>(
      transitionDuration: const Duration(milliseconds: 260),
      reverseTransitionDuration: const Duration(milliseconds: 200),
      pageBuilder: (context, _, _) => FootageViewer(
        frame: frame,
        title: title,
        detail: detail,
        live: live,
        stream: stream,
        clock: clock,
      ),
      transitionsBuilder: (context, animation, _, child) =>
          FadeTransition(opacity: animation, child: child),
    );
  }

  @override
  State<FootageViewer> createState() => _FootageViewerState();
}

class _FootageViewerState extends State<FootageViewer> {
  bool _playing = false;
  bool _offline = false;

  Widget get _badge {
    if (!widget.live) return const _RecordedBadge();
    if (widget.stream == null) return const NoFeedBadge(label: 'NO CAMERA');
    if (_playing) return const LiveBadge();
    return NoFeedBadge(label: _offline ? 'OFFLINE' : 'CONNECTING');
  }

  @override
  Widget build(BuildContext context) {
    final stream = widget.live ? widget.stream : null;
    return Scaffold(
      backgroundColor: Colors.black,
      body: Stack(
        children: [
          Positioned.fill(
            child: InteractiveViewer(
              maxScale: 4,
              child: Stack(
                fit: StackFit.expand,
                children: [
                  Center(child: Image.asset(widget.frame, fit: BoxFit.contain)),
                  if (stream != null)
                    StreamVideo(
                      stream: stream,
                      fit: BoxFit.contain,
                      onLive: (live) => setState(() => _playing = live),
                      onFailed: () => setState(() => _offline = true),
                    ),
                ],
              ),
            ),
          ),
          SafeArea(
            child: Padding(
              padding: const EdgeInsets.fromLTRB(16, 8, 16, 0),
              child: Row(
                children: [
                  RoundIconButton(
                    icon: Icons.close,
                    label: 'Close',
                    onTap: () => Navigator.of(context).maybePop(),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          widget.title,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TelemetryText.serif(
                            17,
                            weight: FontWeight.w700,
                          ),
                        ),
                        const SizedBox(height: 3),
                        Text(
                          widget.detail,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TelemetryText.mono(10, spacing: 1),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(width: 12),
                  _badge,
                ],
              ),
            ),
          ),
          if (widget.live)
            Positioned(
              right: 20,
              bottom: 24,
              child: SafeArea(
                child: CameraClock(
                  camera: stream?.name.toUpperCase() ?? 'CAM 01',
                  clock: widget.clock,
                ),
              ),
            ),
        ],
      ),
    );
  }
}

class _RecordedBadge extends StatelessWidget {
  const _RecordedBadge();

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
      decoration: BoxDecoration(
        color: Colors.black.withValues(alpha: 0.55),
        borderRadius: BorderRadius.circular(999),
        border: Border.all(color: Colors.white.withValues(alpha: 0.12)),
      ),
      child: Text(
        'RECORDED',
        style: TelemetryText.mono(
          10,
          color: AppColors.onSurfaceVariant,
          weight: FontWeight.w700,
        ),
      ),
    );
  }
}
