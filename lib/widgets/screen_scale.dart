import 'dart:math' as math;
import 'dart:ui' show DisplayFeature;

import 'package:flutter/widgets.dart';

/// Draws the whole app a little larger on screens wider than the ones its
/// layouts were made on, so it looks the same size on every phone and tablet.
///
/// Every screen was laid out on a 360-wide Android phone. Most iPhones are
/// 375 to 440 points wide, so the same fixed sizes left them looking small
/// and sparse. Here the app is laid out at the width it was made for and then
/// drawn scaled up to fill the screen: the same layout, only larger. Tablets
/// and iPads keep their own, wider layouts (600 and more), scaled up the same
/// way from a 600-wide one.
///
/// A screen is never scaled so far that it is left shorter than the layouts
/// were made for; those phones and tablets stay as they are, as does any
/// screen within a few points of its reference width.
class ScreenScale extends StatelessWidget {
  const ScreenScale({super.key, required this.child});

  final Widget child;

  /// How much larger to draw the app on a screen of [size].
  static double factorFor(Size size) {
    if (size.isEmpty) return 1;
    // By the short and long sides, so a tablet turned on its side keeps
    // the same factor.
    final width = size.shortestSide;
    final height = size.longestSide;
    final tablet = width >= 600;
    final factor = math.min(
      width / (tablet ? 600 : 360),
      height / (tablet ? 960 : 700),
    );
    if (factor < 1.03) return 1;
    return math.min(factor, tablet ? 1.4 : 1.25);
  }

  @override
  Widget build(BuildContext context) {
    final media = MediaQuery.of(context);
    final factor = factorFor(media.size);
    if (factor == 1) return child;
    final size = media.size / factor;
    // Everything below measures the smaller screen, so the notch, the home
    // indicator and the keyboard take the same share of it as of the real
    // one, and images are picked at the resolution they are drawn at.
    return MediaQuery(
      data: media.copyWith(
        size: size,
        devicePixelRatio: media.devicePixelRatio * factor,
        padding: media.padding / factor,
        viewPadding: media.viewPadding / factor,
        viewInsets: media.viewInsets / factor,
        systemGestureInsets: media.systemGestureInsets / factor,
        displayFeatures: [
          for (final feature in media.displayFeatures)
            DisplayFeature(
              bounds: Rect.fromLTRB(
                feature.bounds.left / factor,
                feature.bounds.top / factor,
                feature.bounds.right / factor,
                feature.bounds.bottom / factor,
              ),
              type: feature.type,
              state: feature.state,
            ),
        ],
      ),
      child: FittedBox(
        fit: BoxFit.fill,
        alignment: Alignment.topLeft,
        child: SizedBox.fromSize(size: size, child: child),
      ),
    );
  }
}
