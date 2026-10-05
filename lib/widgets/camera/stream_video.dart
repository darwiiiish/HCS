import 'package:flutter/material.dart';
import 'package:video_player/video_player.dart';

import '../../controllers/camera_player.dart';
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

/// What the corner of a camera view says the member is looking at: LIVE
/// only while the feed plays; otherwise why the still is showing.
class CameraBadge extends StatelessWidget {
  const CameraBadge({super.key, required this.player});

  /// Null for a stall without a camera.
  final CameraPlayer? player;

  @override
  Widget build(BuildContext context) {
    final player = this.player;
    if (player == null) return const NoFeedBadge(label: 'NO CAMERA');
    return ListenableBuilder(
      listenable: player,
      builder: (context, _) => switch (player.state) {
        CameraPlayerState.live => const LiveBadge(),
        CameraPlayerState.offline => const NoFeedBadge(label: 'OFFLINE'),
        CameraPlayerState.connecting ||
        CameraPlayerState.stopped => const NoFeedBadge(label: 'CONNECTING'),
      },
    );
  }
}
