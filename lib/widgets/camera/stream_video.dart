import 'package:flutter/material.dart';
import 'package:video_player/video_player.dart';

import '../../controllers/camera_player.dart';
import '../../l10n/labels.dart';
import 'live_badge.dart';
import 'no_feed_badge.dart';

/// A [CameraPlayer]'s picture, filling its box; nothing until the feed is
/// live, so whatever is laid under it (the camera's still) shows through.
class StreamVideo extends StatelessWidget {
  const StreamVideo({super.key, required this.player, this.fit = BoxFit.cover});

  final CameraPlayer player;
  final BoxFit fit;

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: player,
      builder: (context, _) {
        final controller = player.controller;
        if (controller == null) return const SizedBox.shrink();
        final size = controller.value.size;
        return ClipRect(
          child: FittedBox(
            fit: fit,
            child: SizedBox(
              width: size.width,
              height: size.height,
              child: VideoPlayer(controller),
            ),
          ),
        );
      },
    );
  }
}

/// Over a real camera's picture while there is none to see: connecting,
/// reconnecting, or catching up (buffering). A spinner on black, never the
/// stall's still, which a member would take for the camera's own picture.
class CameraWaiting extends StatelessWidget {
  const CameraWaiting({super.key, required this.player});

  final CameraPlayer player;

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: player,
      builder: (context, _) {
        final controller = player.controller;
        final spinner = Center(
          child: SizedBox(
            width: 26,
            height: 26,
            child: CircularProgressIndicator(
              strokeWidth: 2.5,
              color: Colors.white.withValues(alpha: 0.8),
            ),
          ),
        );
        if (controller == null) {
          // Offline: the badge says so; nothing is coming to wait for.
          return player.state == CameraPlayerState.offline
              ? const SizedBox.shrink()
              : spinner;
        }
        return ValueListenableBuilder(
          valueListenable: controller,
          builder: (context, value, _) =>
              value.isBuffering || value.size.isEmpty
                  ? spinner
                  : const SizedBox.shrink(),
        );
      },
    );
  }
}

/// What the corner of a camera view says the member is looking at: LIVE
/// only while the feed plays; otherwise why the still is showing.
class CameraBadge extends StatelessWidget {
  const CameraBadge({super.key, required this.player});

  /// Null for a stall without a camera.
  final CameraPlayer? player;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final player = this.player;
    if (player == null) return NoFeedBadge(label: l.badgeNoCamera);
    return ListenableBuilder(
      listenable: player,
      builder: (context, _) => switch (player.state) {
        CameraPlayerState.live => const LiveBadge(),
        CameraPlayerState.offline => NoFeedBadge(label: l.badgeOffline),
        CameraPlayerState.connecting ||
        CameraPlayerState.stopped => NoFeedBadge(label: l.badgeConnecting),
      },
    );
  }
}
