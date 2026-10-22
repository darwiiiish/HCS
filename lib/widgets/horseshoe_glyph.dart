import 'dart:math' as math;

import 'package:flutter/material.dart';

/// A horseshoe the size of an [Icon]: Material has none, so it is drawn.
/// Outlined, or [filled] with the nail holes punched through it.
class HorseshoeGlyph extends StatelessWidget {
  const HorseshoeGlyph({
    super.key,
    this.filled = false,
    this.size = 24,
    required this.color,
  });

  final bool filled;
  final double size;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return CustomPaint(
      size: Size.square(size),
      painter: _HorseshoePainter(filled: filled, color: color),
    );
  }
}

/// A horseshoe, heels down, with three nail holes along each branch, drawn
/// on the same 24-unit grid as a Material icon.
class _HorseshoePainter extends CustomPainter {
  const _HorseshoePainter({required this.filled, required this.color});

  final bool filled;
  final Color color;

  static const Offset _centre = Offset(12, 10.5);
  static const double _outer = 9;
  static const double _inner = 5;

  /// Where the shoe opens between its heels, either side of straight down.
  static const double _gap = 0.55;

  static const List<double> _nails = [0.75, 0.05, -0.65];

  @override
  void paint(Canvas canvas, Size size) {
    canvas.scale(size.width / 24);
    const start = math.pi / 2 + _gap;
    const sweep = 2 * math.pi - 2 * _gap;
    final shoe = Path()
      ..arcTo(
        Rect.fromCircle(center: _centre, radius: _outer),
        start,
        sweep,
        true,
      )
      ..arcTo(
        Rect.fromCircle(center: _centre, radius: _inner),
        start + sweep,
        -sweep,
        false,
      )
      ..close();

    final paint = Paint()..color = color;
    final holes = [
      for (final angle in _nails)
        for (final a in [angle, math.pi - angle])
          _centre + Offset.fromDirection(a, (_outer + _inner) / 2),
    ];
    if (filled) {
      // Solid iron with the nail holes punched through it.
      canvas
        ..saveLayer(Offset.zero & const Size.square(24), Paint())
        ..drawPath(shoe, paint);
      final punch = Paint()..blendMode = BlendMode.clear;
      for (final hole in holes) {
        canvas.drawCircle(hole, 0.95, punch);
      }
      canvas.restore();
    } else {
      canvas.drawPath(
        shoe,
        paint
          ..style = PaintingStyle.stroke
          ..strokeWidth = 1.8
          ..strokeJoin = StrokeJoin.round,
      );
      paint.style = PaintingStyle.fill;
      for (final hole in holes) {
        canvas.drawCircle(hole, 0.85, paint);
      }
    }
  }

  @override
  bool shouldRepaint(_HorseshoePainter oldDelegate) =>
      filled != oldDelegate.filled || color != oldDelegate.color;
}
