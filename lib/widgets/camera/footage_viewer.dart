import 'package:flutter/material.dart';

import '../../controllers/camera_player.dart';
import '../../l10n/labels.dart';
import '../../theme/app_colors.dart';
import '../../theme/app_theme.dart';
import '../../theme/telemetry_text.dart';
import '../round_icon_button.dart';
import 'camera_clock.dart';
import 'stream_video.dart';

/// The stall camera full screen, pinch to look closer. It draws [player] —
/// the same player as the dashboard's feed, so the camera is not opened
/// twice — over [frame], the stall's still, which shows while it connects
/// and stands in when the stall has no camera; the badge says which.
class FootageViewer extends StatelessWidget {
  const FootageViewer({
    super.key,
    required this.frame,
    required this.title,
    required this.detail,
    this.player,
    this.clock = DateTime.now,
  });

  final String frame;
  final String title;
  final String detail;

  /// The camera's live feed; null when the stall has none.
  final CameraPlayer? player;
  final DateTime Function() clock;

  static Route<void> route({
    required String frame,
    required String title,
    required String detail,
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
        player: player,
        clock: clock,
      ),
      transitionsBuilder: (context, animation, _, child) =>
          FadeTransition(opacity: animation, child: child),
    );
  }

  @override
  Widget build(BuildContext context) {
    // Light bar icons over the footage, whatever the theme.
    return AnnotatedRegion(
      value: systemBarsFor(AppPalette.dark),
      child: Scaffold(
        backgroundColor: Colors.black,
        body: Stack(
          children: [
            Positioned.fill(
              child: InteractiveViewer(
                maxScale: 4,
                child: Stack(
                  fit: StackFit.expand,
                  children: [
                    if (player case final player?) ...[
                      StreamVideo(player: player, fit: BoxFit.contain),
                      CameraWaiting(player: player),
                    ],
                  ],
                ),
              ),
            ),
            SafeArea(
              child: Padding(
                padding: const EdgeInsetsDirectional.fromSTEB(
                  16 - RoundIconButton.inset,
                  8 - RoundIconButton.inset,
                  16,
                  0,
                ),
                child: Row(
                  children: [
                    RoundIconButton(
                      icon: Icons.close,
                      label: context.l10n.close,
                      onTap: () => Navigator.of(context).maybePop(),
                      palette: AppPalette.dark,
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
                              color: AppPalette.dark.onSurface,
                            ),
                          ),
                          const SizedBox(height: 3),
                          Text(
                            detail,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TelemetryText.mono(
                              10,
                              spacing: 1,
                              color: AppPalette.dark.outline,
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(width: 12),
                    CameraBadge(player: player),
                  ],
                ),
              ),
            ),
            PositionedDirectional(
              end: 20,
              bottom: 24,
              child: SafeArea(
                child: CameraClock(
                  camera:
                      player?.stream.name.toUpperCase() ??
                      context.l10n.cameraDefault,
                  clock: clock,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
