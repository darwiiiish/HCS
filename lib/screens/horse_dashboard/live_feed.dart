import 'package:flutter/material.dart';

import '../../models/camera_stream.dart';
import '../../theme/app_colors.dart';
import '../../theme/app_fonts.dart';
import '../../widgets/camera/camera_clock.dart';
import '../../widgets/camera/live_badge.dart';
import '../../widgets/camera/no_feed_badge.dart';
import '../../widgets/camera/stream_video.dart';
import '../../widgets/tint_dot.dart';
import 'dashboard_chrome.dart';

/// The stall camera: the horse over its door, live, with what it is doing
/// now. [stream] is played over [frame], a still of the stall, which shows
/// while the feed connects and stands in when the stall has no camera; the
/// badge in the corner says which the member is looking at.
class LiveFeed extends StatefulWidget {
  const LiveFeed({
    super.key,
    required this.frame,
    required this.status,
    required this.clock,
    required this.onExpand,
    this.stream,
    this.onStreamFailed,
  });

  final String frame;

  /// The stall camera's live feed; null when the stall has none.
  final CameraStream? stream;

  /// The feed could not be played (e.g. its ticket ran out).
  final VoidCallback? onStreamFailed;

  final String status;
  final DateTime Function() clock;
  final VoidCallback onExpand;

  @override
  State<LiveFeed> createState() => _LiveFeedState();
}

class _LiveFeedState extends State<LiveFeed>
    with SingleTickerProviderStateMixin {
  /// A slow push in and out, so the frame never sits dead still.
  late final AnimationController _drift = AnimationController(
    vsync: this,
    duration: const Duration(seconds: 18),
  )..repeat(reverse: true);

  bool _live = false;
  bool _offline = false;

  @override
  void didUpdateWidget(LiveFeed oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.stream?.token != widget.stream?.token) _offline = false;
  }

  @override
  void dispose() {
    _drift.dispose();
    super.dispose();
  }

  Widget get _badge {
    if (widget.stream == null) return const NoFeedBadge(label: 'NO CAMERA');
    if (_live) return const LiveBadge();
    return NoFeedBadge(label: _offline ? 'OFFLINE' : 'CONNECTING');
  }

  @override
  Widget build(BuildContext context) {
    return Semantics(
      label: 'Live stall camera',
      button: true,
      child: GestureDetector(
        onTap: widget.onExpand,
        child: Container(
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(24),
            border: Border.all(
              color: AppColors.surfaceContainerHigh.withValues(alpha: 0.9),
            ),
            boxShadow: [
              BoxShadow(
                color: Colors.black.withValues(alpha: 0.45),
                blurRadius: 28,
                spreadRadius: -8,
                offset: const Offset(0, 14),
              ),
            ],
          ),
          child: ClipRRect(
            borderRadius: BorderRadius.circular(23),
            child: AspectRatio(
              aspectRatio: 16 / 10,
              child: Stack(
                fit: StackFit.expand,
                children: [
                  const ColoredBox(color: Colors.black),
                  AnimatedBuilder(
                    animation: _drift,
                    builder: (context, child) => Transform.scale(
                      scale:
                          1.04 +
                          0.05 * Curves.easeInOut.transform(_drift.value),
                      alignment: const Alignment(0, -0.2),
                      child: child,
                    ),
                    child: Image.asset(
                      widget.frame,
                      fit: BoxFit.cover,
                      alignment: const Alignment(-0.1, 0),
                      gaplessPlayback: true,
                    ),
                  ),
                  if (widget.stream case final stream?)
                    StreamVideo(
                      stream: stream,
                      onLive: (live) => setState(() => _live = live),
                      onFailed: () {
                        setState(() => _offline = true);
                        widget.onStreamFailed?.call();
                      },
                    ),
                  // Just enough shade top and bottom to hold the chips.
                  const DecoratedBox(
                    decoration: BoxDecoration(
                      gradient: LinearGradient(
                        begin: Alignment.topCenter,
                        end: Alignment.bottomCenter,
                        colors: [
                          Color(0x59000000),
                          Color(0x00000000),
                          Color(0x00000000),
                          Color(0x66000000),
                        ],
                        stops: [0, 0.28, 0.66, 1],
                      ),
                    ),
                  ),
                  Positioned(top: 14, left: 14, child: _badge),
                  Positioned(
                    top: 16,
                    right: 16,
                    child: CameraClock(
                      camera: widget.stream?.name.toUpperCase() ?? 'CAM 01',
                      clock: widget.clock,
                    ),
                  ),
                  Positioned(
                    left: 14,
                    bottom: 14,
                    child: StatusPill(label: widget.status),
                  ),
                  Positioned(
                    right: 14,
                    bottom: 14,
                    child: Semantics(
                      label: 'Full screen',
                      button: true,
                      child: GlassSquareButton(
                        icon: Icons.fullscreen,
                        onTap: widget.onExpand,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// What the horse is doing now, in the corner of the feed.
class StatusPill extends StatelessWidget {
  const StatusPill({super.key, required this.label});

  final String label;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
      decoration: BoxDecoration(
        color: Colors.black.withValues(alpha: 0.5),
        borderRadius: BorderRadius.circular(999),
        border: Border.all(
          color: AppColors.primaryContainer.withValues(alpha: 0.7),
        ),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          const TintDot(color: AppColors.primary, size: 6),
          const SizedBox(width: 7),
          Text(
            label,
            style: const TextStyle(
              fontFamily: AppFonts.sans,
              fontSize: 12,
              height: 16 / 12,
              fontWeight: FontWeight.w600,
              color: AppColors.primaryFixed,
            ),
          ),
        ],
      ),
    );
  }
}
