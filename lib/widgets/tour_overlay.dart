import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter/scheduler.dart';
import 'package:flutter/services.dart';

import '../models/horse_tap_streak.dart';
import '../services/app_tour.dart';
import 'tour_target.dart';
import '../services/language_controller.dart';
import '../theme/app_colors.dart';
import 'motion.dart';
import 'tour/tour_card.dart';
import 'tour/tour_spotlight.dart';
import 'tour/tour_tap_practice.dart';

/// How long the tour waits for a stop's part of a page to come on screen —
/// a page turning, a dashboard loading — before showing its card on its own,
/// so the member is never left without a way on.
const _kLostAfter = Duration(milliseconds: 2500);

/// Where the horse at the front stands in the stage the tour lights, as a
/// share of its width and height: the middle of its face and neck. The
/// yard's camera never moves, so it is always there (measured on a phone).
const Offset _kHorseInStage = Offset(0.45, 0.32);

/// The Academy's tour, laid over the whole app: the page dimmed around the
/// part of it the tour is on, a gold ring round that part, and a card beside
/// it saying what it is and how to get the most from it.
///
/// It sits above the navigator, so it stays put as the member moves from
/// page to page, and it follows what it lights every frame — as a page
/// scrolls it into view, or the next stop is on another part of the page.
/// Taps go through to what is lit only where the stop asks the member to
/// try it or to tap it; everywhere else they are held back, so the tour
/// cannot be lost by a stray tap.
class TourOverlay extends StatefulWidget {
  const TourOverlay({super.key, required this.tour, required this.child});

  final AppTour tour;
  final Widget child;

  @override
  State<TourOverlay> createState() => _TourOverlayState();
}

class _TourOverlayState extends State<TourOverlay>
    with TickerProviderStateMixin {
  final _stackKey = GlobalKey();
  late final Ticker _ticker = createTicker(_onTick);

  /// The overlay fading in when the tour starts and out when it ends.
  late final AnimationController _presence = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 260),
  );

  /// Each stop's card arriving.
  late final AnimationController _card = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 320),
  );

  /// The ring round a stop to tap, and the finger pointing at it.
  late final AnimationController _pulse = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 1500),
  );

  /// The stop on screen; kept while the overlay fades out after the end.
  TourStop? _stop;

  /// Where the spotlight is, easing towards [TourTargetState.rectIn] of the
  /// stop's target; null while there is nothing to light.
  Rect? _hole;
  bool _scrolled = false;
  Duration _lastTick = Duration.zero;
  Duration _missing = Duration.zero;

  AppTour get _tour => widget.tour;

  @override
  void initState() {
    super.initState();
    _tour.addListener(_onTour);
    WidgetsBinding.instance.addPostFrameCallback((_) => _onTour());
  }

  @override
  void didUpdateWidget(TourOverlay oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.tour == widget.tour) return;
    oldWidget.tour.removeListener(_onTour);
    widget.tour.addListener(_onTour);
  }

  @override
  void dispose() {
    _tour.removeListener(_onTour);
    _ticker.dispose();
    _presence.dispose();
    _card.dispose();
    _pulse.dispose();
    super.dispose();
  }

  void _onTour() {
    if (!mounted) return;
    final stop = _tour.stop;
    if (stop == null) {
      if (_stop == null) return;
      _ticker.stop();
      _pulse.stop();
      _presence.reverse().whenComplete(() {
        if (mounted && !_tour.running) setState(() => _stop = _hole = null);
      });
      return;
    }
    if (stop == _stop && _presence.status != AnimationStatus.reverse) {
      // Still at this stop, with something on it moved on: a tap on the
      // horse ticked off.
      setState(() {});
      return;
    }
    final still = reduceMotion(context);
    setState(() {
      _stop = stop;
      _scrolled = false;
      _missing = Duration.zero;
      if (!stop.spotlit) _hole = null;
    });
    if (!_ticker.isActive) {
      _lastTick = Duration.zero;
      _ticker.start();
    }
    if (still) {
      _presence.value = 1;
      _card.value = 1;
    } else {
      _presence.forward();
      _card.forward(from: 0);
      if (!_pulse.isAnimating) _pulse.repeat();
    }
  }

  RenderBox? get _stackBox {
    final box = _stackKey.currentContext?.findRenderObject();
    return box is RenderBox && box.hasSize ? box : null;
  }

  /// Each frame: finds the stop's part of the page, moves on if the member
  /// has left it behind, and eases the spotlight onto it.
  void _onTick(Duration elapsed) {
    final dt = elapsed - _lastTick;
    _lastTick = elapsed;
    final stop = _tour.stop;
    final stack = _stackBox;
    if (stop == null || stack == null) return;

    // A stop to tap is done once what it leads to is on screen: the next
    // page, or the menu it opened over this one.
    if (stop.action) {
      final after = TourStop.values[stop.index + 1];
      if (after.spotlit && _tour.target(after) != null) {
        return _tour.jumpTo(after);
      }
    }

    Rect? goal;
    var missing = _missing;
    if (stop.spotlit) {
      final target = _tour.target(stop);
      if (target == null) {
        final next = _nextStop(stop);
        if (next != null) return _tour.jumpTo(next);
        missing += dt;
      } else {
        missing = Duration.zero;
        if (!_scrolled) {
          _scrolled = true;
          target.ensureVisible(animate: !reduceMotion(context));
        }
        goal = target.rectIn(stack);
      }
    }

    final from = _hole;
    Rect? hole;
    if (goal == null) {
      hole = null;
    } else if (from == null) {
      // Arrives from wider, closing in on its mark.
      hole = reduceMotion(context) ? goal : goal.inflate(48);
    } else {
      final ease = reduceMotion(context)
          ? 1.0
          : 1 - math.exp(-dt.inMicroseconds / 1e6 * 14);
      hole = Rect.lerp(from, goal, ease);
      if (_near(hole!, goal)) hole = goal;
    }

    final lostChanged = (missing >= _kLostAfter) != (_missing >= _kLostAfter);
    if (lostChanged || !_same(hole, from)) {
      setState(() {
        _hole = hole;
        _missing = missing;
      });
    } else {
      _missing = missing;
    }
  }

  /// Where to go from [stop], whose part is not on screen; null to wait.
  ///
  /// A page still loading holds the tour: on the member's arrival there, it
  /// goes to that page's first stop and waits for it to come. Otherwise,
  /// once the member is on another page, it picks up at that page's first
  /// stop, so every part of it is shown in turn; on this page, it passes on
  /// to the next part that is there (a horse's card when there is none).
  TourStop? _nextStop(TourStop stop) {
    final loading = _tour.loadingPage;
    if (loading != null) {
      return loading == stop.page
          ? null
          : _tour.firstOnPageAfter(stop, loading);
    }
    final later = _tour.nextOnScreenAfter(stop);
    if (later == null || later.page == stop.page) return later;
    return _tour.firstOnPageAfter(stop, later.page) ?? later;
  }

  static bool _near(Rect a, Rect b) =>
      (a.left - b.left).abs() < 0.5 &&
      (a.top - b.top).abs() < 0.5 &&
      (a.right - b.right).abs() < 0.5 &&
      (a.bottom - b.bottom).abs() < 0.5;

  static bool _same(Rect? a, Rect? b) =>
      a == null ? b == null : b != null && _near(a, b);

  void _onNext() {
    HapticFeedback.selectionClick();
    _tour.next();
  }

  void _onBack() {
    HapticFeedback.selectionClick();
    _tour.back();
  }

  void _onEnd() {
    HapticFeedback.selectionClick();
    _tour.finish();
  }

  @override
  Widget build(BuildContext context) {
    final stop = _stop;
    return Stack(
      key: _stackKey,
      children: [
        widget.child,
        if (stop != null)
          Positioned.fill(
            child: FadeTransition(
              opacity: _presence,
              child: _buildTour(context, stop),
            ),
          ),
      ],
    );
  }

  Widget _buildTour(BuildContext context, TourStop stop) {
    final lost = stop.spotlit && _hole == null;
    // Between pages, while the next stop's part of a page comes on screen,
    // the page turns unhindered.
    if (lost && _missing < _kLostAfter) return const SizedBox.shrink();
    final hole = _hole;
    final target = stop.action ? _tour.target(stop) : null;
    // At the stage, once there is a horse in it to tap, the member is set
    // to tap it once and then twice.
    final practised =
        stop == TourStop.stage && (_tour.target(stop)?.ready ?? false)
        ? _tour.practised
        : null;
    return Stack(
      children: [
        Positioned.fill(
          child: IgnorePointer(
            child: CustomPaint(
              painter: TourSpotlightPainter(
                hole: hole,
                pulse: _pulse,
                ring: AppPalette.dark.primary,
                calling:
                    stop.action || (practised != null && !_tour.practiceDone),
              ),
            ),
          ),
        ),
        Positioned.fill(
          child: TourBarrier(hole: stop.action || stop.tryIt ? hole : null),
        ),
        if (hole != null && stop.action) _pointer(context, hole),
        if (hole != null && practised != null && !_tour.practiceDone)
          _tapHint(hole, twice: practised.contains(HorseTapReaction.nudge)),
        Positioned.fill(
          child: _placeCard(
            context,
            hole,
            FadeTransition(
              opacity: _card,
              child: ScaleTransition(
                scale: Tween(begin: 0.94, end: 1.0).animate(
                  CurvedAnimation(parent: _card, curve: Curves.easeOutBack),
                ),
                child: TourCard(
                  stop: stop,
                  name: _tour.memberName,
                  languages: LanguageScope.maybeOf(context),
                  practised: practised,
                  canGoBack: _tour.canGoBack,
                  onBack: _onBack,
                  onNext: _onNext,
                  onEnd: _onEnd,
                  onShowMe: target != null && target.canPress
                      ? () {
                          HapticFeedback.selectionClick();
                          target.press();
                        }
                      : null,
                ),
              ),
            ),
          ),
        ),
      ],
    );
  }

  /// A finger bobbing on what to tap, kept on screen for a tab at its foot.
  Widget _pointer(BuildContext context, Rect hole) {
    final bottom =
        (_stackBox?.size.height ?? double.infinity) -
        MediaQuery.paddingOf(context).bottom;
    return Positioned(
      left: hole.center.dx - 6,
      top: math.min(hole.center.dy, bottom - 52),
      child: IgnorePointer(
        child: AnimatedBuilder(
          animation: _pulse,
          builder: (context, child) => Transform.translate(
            offset: Offset(0, 8 * math.sin(_pulse.value * 2 * math.pi)),
            child: child,
          ),
          child: const Icon(
            Icons.touch_app,
            size: 42,
            color: Colors.white,
            shadows: [Shadow(color: Color(0xCC000000), blurRadius: 12)],
          ),
        ),
      ),
    );
  }

  /// A finger on the horse showing the tap to make next: one press, or two
  /// in quick succession with a 2× beside it, each sending out a ripple.
  Widget _tapHint(Rect hole, {required bool twice}) {
    const box = TourTapHint.box;
    final horse = Offset(
      hole.left + hole.width * _kHorseInStage.dx,
      hole.top + hole.height * _kHorseInStage.dy,
    );
    return Positioned(
      left: horse.dx - box / 2,
      top: horse.dy - box / 2,
      width: box,
      height: box,
      child: IgnorePointer(
        child: TourTapHint(
          key: ValueKey(twice ? 'tour-hint-twice' : 'tour-hint-once'),
          animation: _pulse,
          twice: twice,
          ring: AppPalette.dark.primary,
        ),
      ),
    );
  }

  /// Puts [card] below what is lit, or above it, wherever there is more
  /// room; in the middle of the screen when nothing is lit.
  Widget _placeCard(BuildContext context, Rect? hole, Widget card) {
    final padding = MediaQuery.paddingOf(context);
    return LayoutBuilder(
      builder: (context, box) {
        final size = box.biggest;
        final width = math.min(size.width - 32, 400.0);
        final left = (size.width - width) / 2;
        if (hole == null) {
          return Center(
            child: SizedBox(width: width, child: card),
          );
        }
        const gap = 18.0;
        // Below the card's header and buttons, there is no room for it.
        const needed = 230.0;
        final below = size.height - padding.bottom - hole.bottom - gap;
        final above = hole.top - padding.top - gap;
        final Widget placed;
        if (below >= needed && (below >= above || above < needed)) {
          placed = Positioned(
            left: left,
            width: width,
            top: hole.bottom + gap,
            bottom: padding.bottom + 8,
            child: Align(alignment: Alignment.topCenter, child: card),
          );
        } else if (above >= needed) {
          placed = Positioned(
            left: left,
            width: width,
            top: padding.top + 8,
            bottom: size.height - hole.top + gap,
            child: Align(alignment: Alignment.bottomCenter, child: card),
          );
        } else {
          // What is lit fills the screen: the card goes over its foot.
          placed = Positioned(
            left: left,
            width: width,
            bottom: padding.bottom + 16,
            child: ConstrainedBox(
              constraints: BoxConstraints(maxHeight: size.height * 0.5),
              child: card,
            ),
          );
        }
        return Stack(children: [placed]);
      },
    );
  }
}
