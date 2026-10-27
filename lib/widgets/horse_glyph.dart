import 'dart:math' as math;

import 'package:flutter/material.dart';

/// A horse's posture, drawn as a small side-on silhouette facing right.
enum HorsePose { standing, lyingDown }

/// A horse silhouette the size of an [Icon], for the places a posture is
/// shown: the icon fonts have people standing and lying, but no horses.
class HorseGlyph extends StatelessWidget {
  const HorseGlyph({
    super.key,
    required this.pose,
    this.size = 24,
    required this.color,
    this.neighing = false,
  });

  final HorsePose pose;
  final double size;
  final Color color;

  /// Sound coming from its muzzle: the horse neighing.
  final bool neighing;

  @override
  Widget build(BuildContext context) {
    return SizedBox.square(
      dimension: size,
      child: CustomPaint(painter: _HorsePainter(pose, color, neighing)),
    );
  }
}

class _HorsePainter extends CustomPainter {
  _HorsePainter(this.pose, this.color, this.neighing);

  final HorsePose pose;
  final Color color;
  final bool neighing;

  /// How much smaller the horse is drawn when it neighs, to leave room
  /// before its muzzle for the sound; it keeps its feet on the ground.
  static const double _neighScale = 0.82;

  @override
  void paint(Canvas canvas, Size size) {
    // Drawn on a 24-unit square, like the icon fonts.
    canvas.scale(size.width / 24, size.height / 24);
    final paint = Paint()
      ..color = color
      ..isAntiAlias = true;
    final horse = pose == HorsePose.standing ? _standing() : _lyingDown();
    if (!neighing) {
      canvas.drawPath(horse, paint);
      return;
    }
    canvas
      ..save()
      ..translate(0, 24 * (1 - _neighScale))
      ..scale(_neighScale)
      ..drawPath(horse, paint)
      ..restore();
    // Two arcs spreading out from the muzzle, the outer one fainter.
    final muzzle =
        (pose == HorsePose.standing
                ? const Offset(21.6, 6.4)
                : const Offset(21.7, 8.6)) *
            _neighScale +
        const Offset(0, 24 * (1 - _neighScale));
    final arc = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.4
      ..strokeCap = StrokeCap.round
      ..isAntiAlias = true;
    for (final (radius, alpha) in [(2.2, 1.0), (4.2, 0.6)]) {
      canvas.drawArc(
        Rect.fromCircle(center: muzzle, radius: radius),
        -math.pi / 4 - 0.6,
        1.2,
        false,
        arc..color = color.withValues(alpha: color.a * alpha),
      );
    }
  }

  static Path _standing() => Path()
    // Back, crest, ear and face.
    ..moveTo(4.6, 9.6)
    ..cubicTo(6, 8.6, 9, 8.8, 12.5, 9)
    ..cubicTo(14, 7.5, 15.5, 5.5, 17, 3.6)
    ..lineTo(17.6, 2.4)
    ..lineTo(18.4, 3.4)
    ..cubicTo(19.6, 3.9, 20.8, 5, 21.6, 6.4)
    ..cubicTo(21.9, 7, 21.4, 7.6, 20.8, 7.3)
    ..cubicTo(20, 6.9, 19.2, 6.6, 18.4, 6.8)
    // Throat and chest.
    ..cubicTo(17.6, 8.2, 17, 10, 16.4, 11.6)
    ..cubicTo(16.2, 12.6, 15.9, 13.4, 15.6, 14)
    // Forelegs.
    ..lineTo(15.8, 20.6)
    ..lineTo(14.8, 20.6)
    ..lineTo(14.5, 15.2)
    ..lineTo(13.9, 15.2)
    ..lineTo(13.6, 20.6)
    ..lineTo(12.6, 20.6)
    ..lineTo(12.7, 14.6)
    // Belly and hind legs.
    ..cubicTo(10.5, 14.9, 8.8, 14.9, 7.8, 14.6)
    ..lineTo(7.7, 20.6)
    ..lineTo(6.7, 20.6)
    ..lineTo(6.4, 15.6)
    ..lineTo(6, 15.6)
    ..lineTo(5.6, 20.6)
    ..lineTo(4.6, 20.6)
    ..lineTo(4.9, 14.2)
    ..cubicTo(4.3, 13.2, 4.1, 11.5, 4.6, 9.6)
    ..close()
    // Tail.
    ..moveTo(4.7, 10)
    ..cubicTo(3.4, 10.6, 2.8, 12.6, 2.9, 15.4)
    ..lineTo(3.6, 15.2)
    ..cubicTo(3.7, 13.2, 4.1, 11.8, 4.9, 11.2)
    ..close();

  static Path _lyingDown() => Path()
    // Back, crest, ear and face, the head up.
    ..moveTo(3.5, 17.5)
    ..cubicTo(3.5, 14.5, 6, 12.6, 10, 12.6)
    ..cubicTo(12.2, 12.6, 13.6, 12.4, 14.6, 11.4)
    ..cubicTo(15.6, 9.6, 16.6, 7.6, 17.6, 6)
    ..lineTo(18.1, 4.8)
    ..lineTo(18.9, 5.8)
    ..cubicTo(20, 6.3, 21, 7.3, 21.7, 8.6)
    ..cubicTo(22, 9.2, 21.5, 9.8, 20.9, 9.5)
    ..cubicTo(20.2, 9.2, 19.5, 9, 18.8, 9.2)
    // Throat and chest, a foreleg folded under to the front.
    ..cubicTo(18, 10.6, 17.4, 12.4, 17, 14)
    ..cubicTo(16.8, 15.2, 16.6, 16, 16.4, 16.6)
    ..lineTo(19.4, 17.4)
    ..lineTo(19.4, 18.7)
    ..lineTo(15, 18.9)
    // Belly along the ground.
    ..cubicTo(11, 19.3, 7, 19.3, 4.6, 19.1)
    ..cubicTo(3.9, 18.9, 3.5, 18.3, 3.5, 17.5)
    ..close()
    // Tail.
    ..moveTo(3.8, 15.6)
    ..cubicTo(2.6, 16.4, 2.2, 18, 2.4, 19.4)
    ..lineTo(3.2, 19.3)
    ..cubicTo(3.2, 18.2, 3.5, 17.2, 4.2, 16.6)
    ..close();

  @override
  bool shouldRepaint(_HorsePainter old) =>
      old.pose != pose || old.color != color || old.neighing != neighing;
}
