import 'dart:math' as math;

import 'package:flutter/painting.dart';

/// Whether text may be letter-spaced. Off while the app is in a language
/// whose letters join up (Arabic), where spacing pulls words apart; set by
/// [LanguageController], which rebuilds the app when it changes.
abstract final class Typesetting {
  static bool letterSpacing = true;
}

/// [spacing] as letter spacing, or none where [Typesetting.letterSpacing]
/// says text must not be spaced. Every style that tracks its letters out
/// goes through this.
double tracking(double spacing) => Typesetting.letterSpacing ? spacing : 0;

/// The smallest text the app sets, in logical pixels. Smaller labels — the
/// telemetry's small caps, chips over footage — are set at this instead, so
/// that nothing is too small to read on a phone held at arm's length.
const double kMinFontSize = 11;

/// A typeface set up the way one part of the app uses it — family, colour,
/// weight, tracking and line height — that hands out a [TextStyle] at any
/// size, with any of those overridden for one piece of text.
///
/// Screens declare the faces they use as presets and call them like
/// functions: `serif(20, weight: FontWeight.w700)`. A size under
/// [kMinFontSize] is set at [kMinFontSize].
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
    fontSize: math.max(size, kMinFontSize),
    height: height ?? this.height,
    fontWeight: weight ?? this.weight,
    fontStyle: style ?? this.style,
    letterSpacing: tracking(spacing ?? this.spacing),
    color: color ?? this.color,
  );
}
