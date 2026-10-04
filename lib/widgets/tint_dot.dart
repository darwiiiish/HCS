import 'package:flutter/material.dart';

/// A small solid dot in [color].
class TintDot extends StatelessWidget {
  const TintDot({super.key, required this.color, required this.size});

  final Color color;
  final double size;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(color: color, shape: BoxShape.circle),
    );
  }
}
