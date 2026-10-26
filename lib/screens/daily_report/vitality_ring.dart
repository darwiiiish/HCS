import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../../theme/app_colors.dart';
import '../../l10n/labels.dart';
import '../../utils/formatters.dart';
import 'daily_report_text.dart';

/// The day's score in a thin gold ring that fills to it.
class VitalityRing extends StatelessWidget {
  const VitalityRing({super.key, required this.score});

  final double score;

  @override
  Widget build(BuildContext context) {
    return SizedBox.square(
      dimension: 144,
      child: TweenAnimationBuilder<double>(
        tween: Tween(begin: 0, end: score),
        duration: const Duration(milliseconds: 900),
        curve: Curves.easeOutCubic,
        builder: (context, value, child) =>
            CustomPaint(painter: _RingPainter(value), child: child),
        // Scaled down to fit inside the ring when the phone's text is large.
        child: FittedBox(
          fit: BoxFit.scaleDown,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                percentLabel(score),
                style: DailyReportText.serif(
                  36,
                  color: AppColors.primary,
                  height: 1.1,
                ),
              ),
              const SizedBox(height: 4),
              Text(
                context.l10n.vitality,
                style: DailyReportText.label(
                  9,
                  color: AppColors.onSurfaceVariant.withValues(alpha: 0.8),
                  spacing: 2.2,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _RingPainter extends CustomPainter {
  _RingPainter(this.progress);

  final double progress;

  /// The palette it was made in, so that a change of theme repaints it.
  final AppPalette _palette = AppColors.palette;

  @override
  void paint(Canvas canvas, Size size) {
    // The design's ring: radius 15.8 in a 36-unit box, a 1.2 track under a
    // 1.5 stroke.
    final unit = size.width / 36;
    final rect = Rect.fromCircle(
      center: size.center(Offset.zero),
      radius: 15.8 * unit,
    );
    canvas.drawArc(
      rect,
      0,
      math.pi * 2,
      false,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.2 * unit
        ..color = _palette.outlineVariant.withValues(alpha: 0.5),
    );
    canvas.drawArc(
      rect,
      -math.pi / 2,
      math.pi * 2 * progress.clamp(0, 1),
      false,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.5 * unit
        ..strokeCap = StrokeCap.round
        ..color = _palette.primary,
    );
  }

  @override
  bool shouldRepaint(_RingPainter oldDelegate) =>
      oldDelegate.progress != progress || oldDelegate._palette != _palette;
}
