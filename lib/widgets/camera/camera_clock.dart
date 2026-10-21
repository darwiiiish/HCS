import 'dart:async';

import 'package:flutter/material.dart';

import '../../theme/telemetry_text.dart';

/// The time on the camera's clock, ticking each second.
class CameraClock extends StatefulWidget {
  const CameraClock({super.key, required this.clock});

  final DateTime Function() clock;

  @override
  State<CameraClock> createState() => _CameraClockState();
}

class _CameraClockState extends State<CameraClock> {
  late DateTime _now = widget.clock();
  late final Timer _tick;

  @override
  void initState() {
    super.initState();
    _tick = Timer.periodic(
      const Duration(seconds: 1),
      (_) => setState(() => _now = widget.clock()),
    );
  }

  @override
  void dispose() {
    _tick.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    String two(int n) => n.toString().padLeft(2, '0');
    return Text(
      '${two(_now.hour)}:${two(_now.minute)}:${two(_now.second)}',
      style:
          TelemetryText.mono(
            10,
            color: Colors.white.withValues(alpha: 0.85),
            weight: FontWeight.w500,
          ).copyWith(
            fontFeatures: const [FontFeature.tabularFigures()],
            shadows: const [Shadow(color: Color(0x99000000), blurRadius: 6)],
          ),
    );
  }
}
