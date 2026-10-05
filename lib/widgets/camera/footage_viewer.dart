import 'package:flutter/material.dart';

import '../../controllers/camera_player.dart';
import '../../theme/app_colors.dart';
import '../../theme/telemetry_text.dart';
import '../round_icon_button.dart';
import 'camera_clock.dart';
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
/// clip. The live one draws [player] — the same player as the dashboard's
/// feed, so the camera is not opened twice — over [frame], the stall's
/// still, which shows while it connects and stands in when the stall has no
/// camera. Recorded clips are not kept yet, so a clip opens on its frame
/// rather than pretending to play.
class FootageViewer extends StatelessWidget {
  const FootageViewer({
    super.key,
    required this.frame,
    required this.title,
    required this.detail,
    required this.live,
    this.player,
    this.clock = DateTime.now,
  });

  final String frame;
  final String title;
  final String detail;
  final bool live;

  /// The camera's live feed, for a [live] viewer; null when there is none.
  final CameraPlayer? player;
  final DateTime Function() clock;

  static Route<void> route({
    required String frame,
    required String title,
    required String detail,
    required bool live,
    CameraPlayer? player,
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
        player: player,
        clock: clock,
      ),
      transitionsBuilder: (context, animation, _, child) =>
          FadeTransition(opacity: animation, child: child),
    );
  }

  @override
  Widget build(BuildContext context) {
    final player = live ? this.player : null;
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
                  Center(child: Image.asset(frame, fit: BoxFit.contain)),
                  if (player != null)
                    StreamVideo(player: player, fit: BoxFit.contain),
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
                          title,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TelemetryText.serif(
                            17,
                            weight: FontWeight.w700,
                          ),
                        ),
                        const SizedBox(height: 3),
                        Text(
                          detail,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TelemetryText.mono(10, spacing: 1),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(width: 12),
                  if (live) CameraBadge(player: player) else const _RecordedBadge(),
                ],
              ),
            ),
          ),
          if (live)
            Positioned(
              right: 20,
              bottom: 24,
              child: SafeArea(
                child: CameraClock(
                  camera: player?.stream.name.toUpperCase() ?? 'CAM 01',
                  clock: clock,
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
