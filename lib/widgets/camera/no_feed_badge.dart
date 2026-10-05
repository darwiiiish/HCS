import 'package:flutter/material.dart';

import '../../theme/telemetry_text.dart';

/// Where [LiveBadge] would be when there is no live picture: the frame
/// behind it is a still, and must not pass for the camera.
class NoFeedBadge extends StatelessWidget {
  const NoFeedBadge({super.key, required this.label});

  /// `NO CAMERA` for a stall without one; `CONNECTING`, `OFFLINE`.
  final String label;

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
        label,
        style: TelemetryText.mono(
          10,
          color: Colors.white.withValues(alpha: 0.75),
          weight: FontWeight.w700,
        ),
      ),
    );
  }
}
