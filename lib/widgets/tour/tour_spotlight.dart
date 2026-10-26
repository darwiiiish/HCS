import 'dart:math' as math;

import 'package:flutter/material.dart';

/// How dark the page is around what the tour lights.
const double kTourScrimOpacity = 0.7;

/// The page dimmed all round [hole], with a gold ring round it that, for a
/// stop the member is to tap, pulses outwards.
class TourSpotlightPainter extends CustomPainter {
  TourSpotlightPainter({
    required this.hole,
    required this.pulse,
    required this.ring,
    required this.calling,
  }) : super(repaint: pulse);

  final Rect? hole;
  final Animation<double> pulse;
  final Color ring;
  final bool calling;

  static RRect shape(Rect hole) {
    final rect = hole.inflate(6);
    return RRect.fromRectAndRadius(
      rect,
      Radius.circular(math.min(rect.shortestSide / 2, 20)),
    );
  }

  @override
  void paint(Canvas canvas, Size size) {
    final scrim = Paint()
      ..color = Colors.black.withValues(alpha: kTourScrimOpacity);
    final hole = this.hole;
    if (hole == null) {
      canvas.drawRect(Offset.zero & size, scrim);
      return;
    }
    final spot = shape(hole);
    canvas.drawPath(
      Path()
        ..fillType = PathFillType.evenOdd
        ..addRect(Offset.zero & size)
        ..addRRect(spot),
      scrim,
    );
    final stroke = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 2;
    canvas.drawRRect(spot, stroke..color = ring);
    if (calling) {
      final t = pulse.value;
      canvas.drawRRect(
        spot.inflate(4 + 12 * t),
        stroke..color = ring.withValues(alpha: 0.8 * (1 - t)),
      );
    }
  }

  @override
  bool shouldRepaint(TourSpotlightPainter old) =>
      old.hole != hole || old.ring != ring || old.calling != calling;
}

/// Holds back every tap but those on [hole], which go through to the page.
class TourBarrier extends LeafRenderObjectWidget {
  const TourBarrier({super.key, required this.hole});

  final Rect? hole;

  @override
  RenderObject createRenderObject(BuildContext context) =>
      RenderTourBarrier(hole);

  @override
  void updateRenderObject(
    BuildContext context,
    RenderTourBarrier renderObject,
  ) {
    renderObject.hole = hole;
  }
}

class RenderTourBarrier extends RenderBox {
  RenderTourBarrier(this.hole);

  Rect? hole;

  @override
  bool get sizedByParent => true;

  @override
  Size computeDryLayout(BoxConstraints constraints) => constraints.biggest;

  @override
  bool hitTestSelf(Offset position) {
    final hole = this.hole;
    return hole == null || !TourSpotlightPainter.shape(hole).contains(position);
  }
}
