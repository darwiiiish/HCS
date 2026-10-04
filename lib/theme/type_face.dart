import 'package:flutter/painting.dart';

/// A typeface set up the way one part of the app uses it — family, colour,
/// weight, tracking and line height — that hands out a [TextStyle] at any
/// size, with any of those overridden for one piece of text.
///
/// Screens declare the faces they use as presets and call them like
/// functions: `serif(20, weight: FontWeight.w700)`.
class TypeFace {
  const TypeFace({
    required this.family,
    required this.color,
    this.weight = FontWeight.w500,
    this.spacing = 0,
    this.height = 1.3,
    this.style,
  });

  final String family;
  final Color color;
  final FontWeight weight;

  /// Letter spacing, in logical pixels.
  final double spacing;

  /// Line height, as a multiple of the font size.
  final double height;

  /// Null leaves the style to whatever the text inherits.
  final FontStyle? style;

  TextStyle call(
    double size, {
    Color? color,
    FontWeight? weight,
    double? spacing,
    double? height,
    FontStyle? style,
  }) => TextStyle(
    fontFamily: family,
    fontSize: size,
    height: height ?? this.height,
    fontWeight: weight ?? this.weight,
    fontStyle: style ?? this.style,
    letterSpacing: spacing ?? this.spacing,
    color: color ?? this.color,
  );
}
