import 'package:flutter/material.dart';

import '../../theme/app_colors.dart';
import '../../theme/telemetry_text.dart';
import '../round_icon_button.dart';
import 'camera_clock.dart';
import 'live_badge.dart';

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

/// A camera frame full screen, pinch to look closer: the live feed, or a
/// recorded clip. Until the cameras are connected both show the bay's still,
/// so a clip opens on its frame rather than pretending to play.
class FootageViewer extends StatelessWidget {
  const FootageViewer({
    super.key,
    required this.frame,
    required this.title,
    required this.detail,
    required this.live,
    this.clock = DateTime.now,
  });

  final String frame;
  final String title;
  final String detail;
  final bool live;
  final DateTime Function() clock;

  static Route<void> route({
    required String frame,
    required String title,
    required String detail,
    required bool live,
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
        clock: clock,
      ),
      transitionsBuilder: (context, animation, _, child) =>
          FadeTransition(opacity: animation, child: child),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.black,
      body: Stack(
        children: [
          Positioned.fill(
            child: InteractiveViewer(
              maxScale: 4,
              child: Center(child: Image.asset(frame, fit: BoxFit.contain)),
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
                  if (live) const LiveBadge() else const _RecordedBadge(),
                ],
              ),
            ),
          ),
          if (live)
            Positioned(
              right: 20,
              bottom: 24,
              child: SafeArea(
                child: CameraClock(camera: 'CAM 01', clock: clock),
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
