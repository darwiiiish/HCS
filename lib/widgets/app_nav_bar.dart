import 'dart:math' as math;
import 'dart:ui' show lerpDouble;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../theme/app_colors.dart';

/// The three places the bar at the foot of the stable, a dashboard and its
/// reports moves between, left to right as they stand on the bar.
enum AppTab {
  reports('Reports', 'Reports tab'),
  home('Home', 'Home tab'),
  dashboard('Dashboard', 'Dashboard tab');

  const AppTab(this.label, this.semanticLabel);

  /// The short word shown under the icon.
  final String label;

  /// Read out by screen readers.
  final String semanticLabel;
}

/// Icons only, the tab being looked at lifted out in the saddle-leather gold.
///
/// ### It stays put while the pages change
///
/// Every screen builds its own bar, but all of them are one [Hero]. When a
/// screen is pushed or popped, the bar is lifted out of both pages and held
/// in the same place above them while they transition underneath, with the
/// highlight sliding from the tab left to the tab arrived at. So the bar
/// reads as the frame of the app and only the page in it changes.
///
/// It does no navigating of its own: each screen knows where it sits in the
/// stack (the stable, then a horse's dashboard over it, then its reports over
/// that), so each one says what a tap on a tab means from there.
class AppNavBar extends StatelessWidget {
  const AppNavBar({super.key, required this.current, required this.onSelect});

  /// How tall the bar is above the phone's own bottom inset.
  static const double height = 64;

  static const Object _heroTag = 'app-nav-bar';

  final AppTab current;
  final ValueChanged<AppTab> onSelect;

  @override
  Widget build(BuildContext context) {
    return Hero(
      tag: _heroTag,
      // An iOS swipe back moves the pages too, so it holds the bar as well.
      transitionOnUserGestures: true,
      flightShuttleBuilder: _flight,
      child: _NavBarBody(
        position: current.index.toDouble(),
        onSelect: (tab) {
          if (tab == current) return;
          HapticFeedback.selectionClick();
          onSelect(tab);
        },
      ),
    );
  }

  /// The bar as it is held over the two pages. The flight's animation runs
  /// from the lower page (0) to the upper one (1) whichever way the member is
  /// going, so the highlight is placed between their two tabs by it.
  static Widget _flight(
    BuildContext flightContext,
    Animation<double> animation,
    HeroFlightDirection direction,
    BuildContext fromHeroContext,
    BuildContext toHeroContext,
  ) {
    AppTab tabOf(BuildContext heroContext) =>
        heroContext.findAncestorWidgetOfExactType<AppNavBar>()!.current;
    final from = tabOf(fromHeroContext);
    final to = tabOf(toHeroContext);
    final (lower, upper) = direction == HeroFlightDirection.push
        ? (from, to)
        : (to, from);
    final slide = CurvedAnimation(
      parent: animation,
      curve: Curves.easeInOutCubic,
    );
    return AnimatedBuilder(
      animation: slide,
      builder: (context, _) => _NavBarBody(
        position: lerpDouble(lower.index, upper.index, slide.value)!,
      ),
    );
  }
}

/// The bar itself, with the highlight at [position]: a tab's index when it
/// is resting on that tab, somewhere between two while it slides.
class _NavBarBody extends StatelessWidget {
  const _NavBarBody({required this.position, this.onSelect});

  final double position;

  /// Null while the bar is in flight between two pages.
  final ValueChanged<AppTab>? onSelect;

  static const double _pillWidth = 56;
  static const double _pillHeight = 30;

  /// Icon pill, gap and one line of label, centred in the bar.
  static const double _contentHeight = _pillHeight + _NavItem.labelGap + 14;

  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      decoration: BoxDecoration(
        color: AppColors.surfaceContainerLowest,
        border: Border(
          top: BorderSide(
            color: AppColors.surfaceContainerHigh.withValues(alpha: 0.9),
          ),
        ),
      ),
      child: SafeArea(
        top: false,
        child: SizedBox(
          height: AppNavBar.height,
          child: LayoutBuilder(
            builder: (context, constraints) {
              final slot = constraints.maxWidth / AppTab.values.length;
              return Stack(
                children: [
                  Positioned(
                    left: (position + 0.5) * slot - _pillWidth / 2,
                    top: (AppNavBar.height - _contentHeight) / 2,
                    width: _pillWidth,
                    height: _pillHeight,
                    child: DecoratedBox(
                      decoration: BoxDecoration(
                        color: AppColors.primary.withValues(alpha: 0.14),
                        borderRadius: BorderRadius.circular(_pillHeight / 2),
                      ),
                    ),
                  ),
                  Row(
                    children: [
                      for (final tab in AppTab.values)
                        Expanded(
                          child: _NavItem(
                            tab: tab,
                            // 0 on the highlight, 1 a whole tab or more away.
                            distance: (position - tab.index).abs().clamp(0, 1),
                            onTap: onSelect == null
                                ? null
                                : () => onSelect!(tab),
                          ),
                        ),
                    ],
                  ),
                ],
              );
            },
          ),
        ),
      ),
    );
  }
}

class _NavItem extends StatelessWidget {
  const _NavItem({required this.tab, required this.distance, this.onTap});

  final AppTab tab;
  final double distance;
  final VoidCallback? onTap;

  static const double labelGap = 3;

  @override
  Widget build(BuildContext context) {
    final selected = distance < 0.5;
    final color = Color.lerp(AppColors.primary, AppColors.outline, distance)!;
    return Semantics(
      label: tab.semanticLabel,
      button: true,
      selected: selected,
      excludeSemantics: true,
      child: GestureDetector(
        onTap: onTap,
        behavior: HitTestBehavior.opaque,
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            // Same height as the highlight pill, so the icon sits in its middle.
            SizedBox(
              height: _NavBarBody._pillHeight,
              child: Center(
                child: _TabGlyph(tab: tab, selected: selected, color: color),
              ),
            ),
            const SizedBox(height: labelGap),
            Text(
              tab.label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              // Fixed size so a large system font can't break the bar's height.
              textScaler: TextScaler.noScaling,
              style: TextStyle(
                fontSize: 11,
                height: 14 / 11,
                letterSpacing: 0.2,
                // The bar flies in an overlay with no Material, which would
                // otherwise underline the text.
                decoration: TextDecoration.none,
                fontWeight: selected ? FontWeight.w600 : FontWeight.w500,
                color: color,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// Each tab's icon, drawn from the stable: the record book for the
/// reports, the barn for home and a horseshoe for the horse's own
/// dashboard. Outlined at rest, filled on the tab being looked at.
class _TabGlyph extends StatelessWidget {
  const _TabGlyph({
    required this.tab,
    required this.selected,
    required this.color,
  });

  final AppTab tab;
  final bool selected;
  final Color color;

  static const double _size = 24;

  @override
  Widget build(BuildContext context) {
    final icon = switch (tab) {
      AppTab.reports =>
        selected ? Icons.history_edu : Icons.history_edu_outlined,
      AppTab.home => selected ? Icons.warehouse : Icons.warehouse_outlined,
      // Material has no horseshoe, so it is drawn.
      AppTab.dashboard => null,
    };
    if (icon != null) return Icon(icon, size: _size, color: color);
    return CustomPaint(
      size: const Size.square(_size),
      painter: _HorseshoePainter(filled: selected, color: color),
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
