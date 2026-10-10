import 'package:flutter/material.dart';

import '../../controllers/camera_player.dart';
import '../../theme/app_colors.dart';
import '../../l10n/labels.dart';
import '../../theme/app_fonts.dart';
import '../../widgets/camera/camera_clock.dart';
import '../../widgets/camera/stream_video.dart';
import '../../widgets/motion.dart';
import '../../widgets/tint_dot.dart';
import 'dashboard_chrome.dart';

/// The stall camera: the horse over its door, live, with what it is doing
/// now. [player]'s feed is drawn over [frame], a still of the stall, which
/// shows while the feed connects and stands in when the stall has no camera;
/// the badge in the corner says which the member is looking at.
class LiveFeed extends StatefulWidget {
  const LiveFeed({
    super.key,
    required this.frame,
    required this.status,
    required this.clock,
    required this.onExpand,
    this.player,
  });

  final String frame;

  /// The stall camera's live feed; null when the stall has none.
  final CameraPlayer? player;

  final String status;
  final DateTime Function() clock;
  final VoidCallback onExpand;

  @override
  State<LiveFeed> createState() => _LiveFeedState();
}

class _LiveFeedState extends State<LiveFeed>
    with SingleTickerProviderStateMixin {
  /// A slow push in and out, so the still never sits dead still. It stops
  /// while the live feed covers the still: there is no point redrawing a
  /// picture nobody can see under a video, every frame.
  late final AnimationController _drift = AnimationController(
    vsync: this,
    duration: const Duration(seconds: 18),
  );

  @override
  void initState() {
    super.initState();
    widget.player?.addListener(_syncDrift);
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _syncDrift();
  }

  @override
  void didUpdateWidget(LiveFeed oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.player != widget.player) {
      oldWidget.player?.removeListener(_syncDrift);
      widget.player?.addListener(_syncDrift);
      _syncDrift();
    }
  }

  @override
  void dispose() {
    widget.player?.removeListener(_syncDrift);
    _drift.dispose();
    super.dispose();
  }

  void _syncDrift() {
    final live = widget.player?.state == CameraPlayerState.live;
    if (live) {
      _drift.stop();
    } else {
      _drift.loop(context);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Semantics(
      label: context.l10n.liveCamera,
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
                color: AppColors.shadow(0.45),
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
                  if (widget.player case final player?)
                    StreamVideo(player: player),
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
                  // The feed's own chrome mirrors with the page; the picture
                  // under it does not.
                  PositionedDirectional(
                    top: 14,
                    start: 14,
                    child: CameraBadge(player: widget.player),
                  ),
                  PositionedDirectional(
                    top: 16,
                    end: 16,
                    child: CameraClock(
                      camera:
                          widget.player?.stream.name.toUpperCase() ??
                          context.l10n.cameraDefault,
                      clock: widget.clock,
                    ),
                  ),
                  PositionedDirectional(
                    start: 14,
                    bottom: 14,
                    child: StatusPill(label: widget.status),
                  ),
                  PositionedDirectional(
                    end: 14 - GlassSquareButton.inset,
                    bottom: 14 - GlassSquareButton.inset,
                    child: GlassSquareButton(
                      icon: Icons.fullscreen,
                      label: context.l10n.fullScreen,
                      onTap: widget.onExpand,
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
    // Over the footage, which is dark in either theme.
    const colors = AppPalette.dark;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
      decoration: BoxDecoration(
        color: Colors.black.withValues(alpha: 0.5),
        borderRadius: BorderRadius.circular(999),
        border: Border.all(
          color: colors.primaryContainer.withValues(alpha: 0.7),
        ),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          TintDot(color: colors.primary, size: 6),
          const SizedBox(width: 7),
          Text(
            label,
            style: TextStyle(
              fontFamily: AppFonts.sans,
              fontSize: 12,
              height: 16 / 12,
              fontWeight: FontWeight.w600,
              color: colors.primaryFixed,
            ),
          ),
        ],
      ),
    );
  }
}
