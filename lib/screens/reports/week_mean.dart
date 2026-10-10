import 'dart:math' as math;

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';

import '../../theme/app_colors.dart';
import '../../l10n/labels.dart';
import 'reports_text.dart';

/// The mean wellness over the last [days] days, and a line through
/// them.
class WeekMean extends StatelessWidget {
  const WeekMean({
    super.key,
    required this.days,
    required this.mean,
    required this.values,
  });

  /// How many days the mean covers, today included.
  final int days;

  /// Null when no day falls in the week.
  final double? mean;

  /// Each day's wellness, oldest first.
  final List<double> values;

  @override
  Widget build(BuildContext context) {
    final mean = this.mean;
    return Container(
      padding: const EdgeInsets.fromLTRB(0, 16, 0, 20),
      decoration: BoxDecoration(
        border: Border(
          bottom: BorderSide(
            color: AppColors.outlineVariant.withValues(alpha: 0.3),
          ),
        ),
      ),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  mean == null ? '—' : '${(mean * 100).toStringAsFixed(1)}%',
                  style: ReportsText.serif(
                    38,
                    color: AppColors.primary,
                    height: 1,
                  ),
                ),
                const SizedBox(height: 6),
                Text(context.l10n.dayMean(days), style: ReportsText.label(11)),
              ],
            ),
          ),
          const SizedBox(width: 12),
          SizedBox(
            width: 128,
            height: 40,
            child: CustomPaint(painter: _SparklinePainter(values)),
          ),
        ],
      ),
    );
  }
}

/// A smooth line through [values], ending in a dot on the latest one.
class _SparklinePainter extends CustomPainter {
  _SparklinePainter(this.values);

  final List<double> values;

  /// The palette it was made in, so that a change of theme repaints it.
  final AppPalette _palette = AppColors.palette;

  /// The least spread of wellness the box's height stands for.
  static const _minSpan = 0.08;

  @override
  void paint(Canvas canvas, Size size) {
    if (values.isEmpty) return;
    // Room for the dot on the right, and for the curve to swing past the
    // highest and lowest days.
    const dot = 3.0;
    const inset = 6.0;
    // At least [_minSpan] tall, so a steady week reads as the gentle line
    // it is rather than a scribble stretched to fill the box.
    final low = values.reduce(math.min);
    final high = values.reduce(math.max);
    final pad = math.max(0.0, _minSpan - (high - low)) / 2;
    final lo = low - pad;
    final hi = high + pad;
    final points = [
      for (var i = 0; i < values.length; i++)
        Offset(
          values.length == 1
              ? size.width - dot
              : (size.width - dot) * i / (values.length - 1),
          hi == lo
              ? size.height / 2
              : size.height -
                    inset -
                    (size.height - 2 * inset) * (values[i] - lo) / (hi - lo),
        ),
    ];

    final ink = _palette.primary.withValues(alpha: 0.95);
    if (points.length > 1) {
      // Catmull-Rom through every day, as cubic Béziers.
      final path = Path()..moveTo(points.first.dx, points.first.dy);
      for (var i = 0; i < points.length - 1; i++) {
        final p0 = points[math.max(i - 1, 0)];
        final p1 = points[i];
        final p2 = points[i + 1];
        final p3 = points[math.min(i + 2, points.length - 1)];
        final c1 = p1 + (p2 - p0) / 6;
        final c2 = p2 - (p3 - p1) / 6;
        path.cubicTo(c1.dx, c1.dy, c2.dx, c2.dy, p2.dx, p2.dy);
      }
      canvas.drawPath(
        path,
        Paint()
          ..color = ink
          ..style = PaintingStyle.stroke
          ..strokeWidth = 2
          ..strokeCap = StrokeCap.round
          ..strokeJoin = StrokeJoin.round,
      );
    }
    canvas.drawCircle(points.last, dot, Paint()..color = _palette.primary);
  }

  @override
  bool shouldRepaint(_SparklinePainter oldDelegate) =>
      !listEquals(oldDelegate.values, values) ||
      oldDelegate._palette != _palette;
}
