import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter/scheduler.dart';
import 'package:flutter/services.dart';

import '../l10n/labels.dart';
import '../models/app_language.dart';
import '../models/horse_tap_streak.dart';
import '../services/app_tour.dart';
import '../services/language_controller.dart';
import '../theme/app_colors.dart';
import '../theme/app_fonts.dart';
import '../theme/type_face.dart';
import 'horse_glyph.dart';
import 'horseshoe_glyph.dart';
import 'motion.dart';
import 'tappable.dart';

/// How long the tour waits for a stop's part of a page to come on screen —
/// a page turning, a dashboard loading — before showing its card on its own,
/// so the member is never left without a way on.
const _kLostAfter = Duration(milliseconds: 2500);

/// How dark the page is around what the tour lights.
const double _kScrimOpacity = 0.7;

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
        stop == TourStop.stage && (_tour.target(stop)?.widget.ready ?? false)
        ? _tour.practised
        : null;
    return Stack(
      children: [
        Positioned.fill(
          child: IgnorePointer(
            child: CustomPaint(
              painter: _SpotlightPainter(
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
          child: _Barrier(hole: stop.action || stop.tryIt ? hole : null),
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
                child: _TourCard(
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
    const box = _TapHint.box;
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
        child: _TapHint(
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

/// The page dimmed all round [hole], with a gold ring round it that, for a
/// stop the member is to tap, pulses outwards.
class _SpotlightPainter extends CustomPainter {
  _SpotlightPainter({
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
      ..color = Colors.black.withValues(alpha: _kScrimOpacity);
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
  bool shouldRepaint(_SpotlightPainter old) =>
      old.hole != hole || old.ring != ring || old.calling != calling;
}

/// Holds back every tap but those on [hole], which go through to the page.
class _Barrier extends LeafRenderObjectWidget {
  const _Barrier({required this.hole});

  final Rect? hole;

  @override
  RenderObject createRenderObject(BuildContext context) => _RenderBarrier(hole);

  @override
  void updateRenderObject(BuildContext context, _RenderBarrier renderObject) {
    renderObject.hole = hole;
  }
}

class _RenderBarrier extends RenderBox {
  _RenderBarrier(this.hole);

  Rect? hole;

  @override
  bool get sizedByParent => true;

  @override
  Size computeDryLayout(BoxConstraints constraints) => constraints.biggest;

  @override
  bool hitTestSelf(Offset position) {
    final hole = this.hole;
    return hole == null || !_SpotlightPainter.shape(hole).contains(position);
  }
}

/// What the tour says at a stop, with the way on.
class _TourCard extends StatelessWidget {
  const _TourCard({
    required this.stop,
    required this.name,
    required this.languages,
    required this.practised,
    required this.canGoBack,
    required this.onBack,
    required this.onNext,
    required this.onEnd,
    required this.onShowMe,
  });

  final TourStop stop;

  /// Who the tour is greeting.
  final String name;

  /// The languages the member may pick the tour's from, at
  /// [TourStop.language].
  final LanguageController? languages;

  /// How the horse has answered so far, at a [TourStop.stage] with a horse
  /// to tap; null where there is nothing to practise.
  final Set<HorseTapReaction>? practised;
  final bool canGoBack;
  final VoidCallback onBack;
  final VoidCallback onNext;
  final VoidCallback onEnd;

  /// Does a stop's tap for the member; null where there is nothing to do.
  final VoidCallback? onShowMe;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final (title, body) = _words(context);
    final step = TourStop.steps.indexOf(stop);
    final eyebrow = step < 0
        ? l.academyTitle
        : l.tourStepOf(step + 1, TourStop.steps.length);
    // A stop to tap offers to tap it for the member; one whose button is
    // not on screen (its page would not load) lets them carry on instead.
    final showMe = onShowMe;
    final primary = switch (stop) {
      TourStop.welcome => l.tourStart,
      TourStop.finish => l.tourFinish,
      _ when showMe != null => l.tourShowMe,
      _ => l.tourNext,
    };
    final onPrimary = showMe ?? onNext;
    // At the stage, the way on stays locked until the horse has answered
    // both ways.
    final practised = this.practised;
    final locked =
        practised != null && practised.length < HorseTapReaction.values.length;

    return Material(
      type: MaterialType.transparency,
      child: Container(
        padding: const EdgeInsetsDirectional.fromSTEB(18, 16, 10, 14),
        decoration: BoxDecoration(
          color: AppColors.surfaceContainerLow,
          borderRadius: BorderRadius.circular(22),
          border: Border.all(color: AppColors.primary.withValues(alpha: 0.4)),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withValues(alpha: 0.35),
              blurRadius: 30,
              offset: const Offset(0, 12),
            ),
          ],
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Container(
                  width: 40,
                  height: 40,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: AppColors.action,
                  ),
                  alignment: Alignment.center,
                  child: _StopMark(
                    stop: stop,
                    size: 24,
                    color: AppColors.onAction,
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        eyebrow.toUpperCase(),
                        style: TextStyle(
                          fontFamily: AppFonts.mono,
                          fontSize: kMinFontSize,
                          fontWeight: FontWeight.w700,
                          letterSpacing: tracking(1.4),
                          color: AppColors.primary,
                        ),
                      ),
                      const SizedBox(height: 3),
                      Semantics(
                        header: true,
                        liveRegion: true,
                        child: Text(
                          title,
                          style: TextStyle(
                            fontFamily: AppFonts.serif,
                            fontSize: 20,
                            height: 1.2,
                            fontWeight: FontWeight.w700,
                            color: AppColors.onSurface,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
                if (stop != TourStop.finish)
                  Tappable(
                    key: const ValueKey('tour-end'),
                    label: l.tourEnd,
                    onTap: onEnd,
                    child: Padding(
                      padding: const EdgeInsetsDirectional.only(start: 8),
                      child: Text(
                        l.tourSkip.toUpperCase(),
                        style: TextStyle(
                          fontFamily: AppFonts.mono,
                          fontSize: kMinFontSize,
                          fontWeight: FontWeight.w700,
                          letterSpacing: tracking(1.4),
                          color: AppColors.onSurfaceVariant,
                        ),
                      ),
                    ),
                  ),
              ],
            ),
            const SizedBox(height: 10),
            Flexible(
              child: SingleChildScrollView(
                padding: const EdgeInsetsDirectional.only(end: 8),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    // What to do with the horse comes first, where it is
                    // seen even when the card is short of room.
                    if (practised != null) ...[
                      _TapPractice(practised: practised),
                      if (locked) ...[
                        const SizedBox(height: 10),
                        _Prompt(
                          icon: Icons.lock_outline,
                          text: l.tourPracticeLocked,
                        ),
                      ],
                      const SizedBox(height: 12),
                    ],
                    Text(
                      body,
                      style: TextStyle(
                        fontFamily: AppFonts.sans,
                        fontSize: 14,
                        height: 20 / 14,
                        color: AppColors.onSurfaceVariant,
                      ),
                    ),
                    if (stop == TourStop.language && languages != null) ...[
                      const SizedBox(height: 14),
                      _LanguagePicker(languages: languages!, onPicked: onNext),
                    ],
                  ],
                ),
              ),
            ),
            if (stop.action) ...[
              const SizedBox(height: 10),
              _Prompt(icon: Icons.touch_app, text: l.tourDoIt),
            ],
            const SizedBox(height: 12),
            Padding(
              padding: const EdgeInsetsDirectional.only(end: 8),
              child: Row(
                children: [
                  if (canGoBack)
                    TextButton(
                      key: const ValueKey('tour-back'),
                      onPressed: onBack,
                      style: TextButton.styleFrom(
                        foregroundColor: AppColors.onSurfaceVariant,
                      ),
                      child: Text(
                        l.tourBack,
                        style: TextStyle(
                          fontFamily: AppFonts.sans,
                          fontSize: 14,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                  const Spacer(),
                  if (locked)
                    _PrimaryButton(
                      key: const ValueKey('tour-next-locked'),
                      label: primary,
                      onTap: null,
                    )
                  else
                    _PrimaryButton(
                      key: const ValueKey('tour-next'),
                      label: primary,
                      onTap: onPrimary,
                    ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  (String, String) _words(BuildContext context) {
    final l = context.l10n;
    return switch (stop) {
      TourStop.language => (l.tourLanguageTitle, l.tourLanguageBody),
      TourStop.welcome => (
        l.tourWelcomeTitle(name.isEmpty ? l.memberFallbackName : name),
        l.tourWelcomeBody,
      ),
      TourStop.stage => (l.tourStageTitle, l.tourStageBody),
      TourStop.card => (l.tourCardTitle, l.tourCardBody),
      TourStop.translator => (l.tourTranslatorTitle, l.tourTranslatorBody),
      TourStop.sound => (l.tourSoundTitle, l.tourSoundBody),
      TourStop.enter => (l.tourEnterTitle, l.tourEnterBody),
      TourStop.camera => (l.tourCameraTitle, l.tourCameraBody),
      TourStop.wellness => (l.tourWellnessTitle, l.tourWellnessBody),
      TourStop.vitals => (l.tourVitalsTitle, l.tourVitalsBody),
      TourStop.behaviour => (l.tourBehaviourTitle, l.tourBehaviourBody),
      TourStop.reportsTab => (l.tourReportsTabTitle, l.tourReportsTabBody),
      TourStop.mean => (l.tourMeanTitle, l.tourMeanBody),
      TourStop.calendar => (l.tourCalendarTitle, l.tourCalendarBody),
      TourStop.feed => (l.tourFeedTitle, l.tourFeedBody),
      TourStop.reportDay => (l.tourReportDayTitle, l.tourReportDayBody),
      TourStop.reportVitality => (
        l.tourReportVitalityTitle,
        l.tourReportVitalityBody,
      ),
      TourStop.reportPillars => (
        l.tourReportPillarsTitle,
        l.tourReportPillarsBody,
      ),
      TourStop.reportMoments => (
        l.tourReportMomentsTitle,
        l.tourReportMomentsBody,
      ),
      TourStop.reportShare => (l.tourReportShareTitle, l.tourReportShareBody),
      TourStop.reportBack => (l.tourReportBackTitle, l.tourReportBackBody),
      TourStop.homeTab => (l.tourHomeTabTitle, l.tourHomeTabBody),
      TourStop.menu => (l.tourMenuTitle, l.tourMenuBody),
      // The menu's own words for its rows.
      TourStop.drawerProfile => (l.drawerProfile, l.tourDrawerProfileBody),
      TourStop.drawerLanguage => (l.drawerLanguage, l.tourDrawerLanguageBody),
      TourStop.drawerAppearance => (
        l.drawerAppearance,
        l.tourDrawerAppearanceBody,
      ),
      TourStop.drawerSupport => (l.drawerSupport, l.tourDrawerSupportBody),
      TourStop.drawerPrivacy => (l.drawerPrivacy, l.tourDrawerPrivacyBody),
      TourStop.drawerAcademy => (l.drawerAcademy, l.tourDrawerAcademyBody),
      TourStop.drawerLogOut => (l.drawerLogOut, l.tourDrawerLogOutBody),
      TourStop.finish => (l.tourFinishTitle, l.tourFinishBody),
    };
  }
}

/// What the member must do to carry on, in the tour's gold.
/// A stop's mark: its icon, or the stable glyph drawn for it.
class _StopMark extends StatelessWidget {
  const _StopMark({
    required this.stop,
    required this.size,
    required this.color,
  });

  final TourStop stop;
  final double size;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return switch (stop.glyph) {
      TourGlyph.horse => HorseGlyph(
        pose: HorsePose.standing,
        size: size,
        color: color,
      ),
      TourGlyph.horseLying => HorseGlyph(
        pose: HorsePose.lyingDown,
        size: size,
        color: color,
      ),
      TourGlyph.horseNeighing => HorseGlyph(
        pose: HorsePose.standing,
        size: size,
        color: color,
        neighing: true,
      ),
      TourGlyph.horseshoe => HorseshoeGlyph(
        filled: true,
        size: size,
        color: color,
      ),
      // Icons sit a touch inside their box; drawn marks fill theirs.
      null => Icon(stop.icon, size: size - 4, color: color),
    };
  }
}

class _Prompt extends StatelessWidget {
  const _Prompt({required this.icon, required this.text});

  final IconData icon;
  final String text;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Icon(icon, size: 16, color: AppColors.action),
        const SizedBox(width: 8),
        Expanded(
          child: Text(
            text,
            style: TextStyle(
              fontFamily: AppFonts.sans,
              fontSize: 13,
              fontWeight: FontWeight.w700,
              color: AppColors.primary,
            ),
          ),
        ),
      ],
    );
  }
}

/// The two ways to tap the horse the stage has the member make, as numbered
/// steps: tap once for a nudge, then twice quickly for a rear-up. The step
/// to do next is lit; each is ticked off as the horse answers it, and a well
/// done follows once it has answered both.
class _TapPractice extends StatelessWidget {
  const _TapPractice({required this.practised});

  final Set<HorseTapReaction> practised;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final once = practised.contains(HorseTapReaction.nudge);
    final twice = practised.contains(HorseTapReaction.rearUp);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _PracticeStep(
          key: const ValueKey('tour-practice-once'),
          number: 1,
          taps: 1,
          title: l.tourTapOnce,
          result: l.tourTapOnceResult,
          done: once,
          current: !once,
        ),
        const SizedBox(height: 8),
        _PracticeStep(
          key: const ValueKey('tour-practice-twice'),
          number: 2,
          taps: 2,
          title: l.tourTapTwice,
          result: l.tourTapTwiceResult,
          done: twice,
          current: once && !twice,
        ),
        if (once && twice) ...[
          const SizedBox(height: 10),
          Semantics(
            liveRegion: true,
            child: Text(
              l.tourPracticeDone,
              style: TextStyle(
                fontFamily: AppFonts.sans,
                fontSize: 13,
                fontWeight: FontWeight.w700,
                color: AppColors.primary,
              ),
            ),
          ),
        ],
      ],
    );
  }
}

/// One way of tapping the horse: its number (a tick once done), what to do,
/// with as many fingers as taps, and what the horse does in answer.
class _PracticeStep extends StatelessWidget {
  const _PracticeStep({
    super.key,
    required this.number,
    required this.taps,
    required this.title,
    required this.result,
    required this.done,
    required this.current,
  });

  final int number;
  final int taps;
  final String title;
  final String result;
  final bool done;

  /// Whether this is the step to do next, lit for the member.
  final bool current;

  @override
  Widget build(BuildContext context) {
    final duration = reduceMotion(context)
        ? Duration.zero
        : const Duration(milliseconds: 240);
    final lit = done || current;
    return Semantics(
      checked: done,
      child: AnimatedContainer(
        duration: duration,
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
        decoration: BoxDecoration(
          color: current
              ? AppColors.primary.withValues(alpha: 0.12)
              : AppColors.surfaceContainer,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(
            width: current ? 1.5 : 1,
            color: current
                ? AppColors.primary
                : done
                ? AppColors.primary.withValues(alpha: 0.4)
                : AppColors.surfaceContainerHigh,
          ),
        ),
        child: Row(
          children: [
            AnimatedSwitcher(
              duration: duration,
              transitionBuilder: (child, animation) =>
                  ScaleTransition(scale: animation, child: child),
              child: done
                  ? Icon(
                      Icons.check_circle,
                      key: const ValueKey(true),
                      size: 28,
                      color: AppColors.action,
                    )
                  : Container(
                      key: const ValueKey(false),
                      width: 28,
                      height: 28,
                      alignment: Alignment.center,
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        color: current
                            ? AppColors.action
                            : AppColors.surfaceContainerHigh,
                      ),
                      child: Text(
                        '$number',
                        style: TextStyle(
                          fontFamily: AppFonts.sans,
                          fontSize: 14,
                          fontWeight: FontWeight.w800,
                          color: current
                              ? AppColors.onAction
                              : AppColors.onSurfaceVariant,
                        ),
                      ),
                    ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    title,
                    style: TextStyle(
                      fontFamily: AppFonts.sans,
                      fontSize: 14,
                      height: 18 / 14,
                      fontWeight: FontWeight.w700,
                      color: lit
                          ? AppColors.onSurface
                          : AppColors.onSurfaceVariant,
                    ),
                  ),
                  Text(
                    result,
                    style: TextStyle(
                      fontFamily: AppFonts.sans,
                      fontSize: 12,
                      height: 16 / 12,
                      color: AppColors.onSurfaceVariant,
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(width: 6),
            // As many fingers as taps.
            for (var i = 0; i < taps; i++)
              Icon(
                Icons.touch_app,
                size: 18,
                color: lit
                    ? AppColors.action
                    : AppColors.onSurfaceVariant.withValues(alpha: 0.6),
              ),
          ],
        ),
      ),
    );
  }
}

/// A finger pressing on the middle of its box, once or ([twice]) twice in
/// quick succession, each press sending out a ripple in [ring], over and
/// over in time with [animation]. A double is marked 2× as well, so it reads
/// as two taps at a glance. Still, with no ripples, when motion is reduced.
class _TapHint extends StatelessWidget {
  const _TapHint({
    super.key,
    required this.animation,
    required this.twice,
    required this.ring,
  });

  /// The side of the square the hint is drawn in.
  static const double box = 120;

  final Animation<double> animation;
  final bool twice;
  final Color ring;

  /// Where in each round of [animation] the finger comes down.
  List<double> get _presses => twice ? const [0.12, 0.3] : const [0.12];

  /// How far down the finger is at [t]: 0 up, 1 pressed.
  double _down(double t) {
    var down = 0.0;
    for (final at in _presses) {
      final d = 1 - (t - at).abs() / 0.07;
      if (d > down) down = d;
    }
    return down;
  }

  @override
  Widget build(BuildContext context) {
    const finger = 52.0;
    return AnimatedBuilder(
      animation: animation,
      builder: (context, _) {
        final t = animation.value;
        final down = _down(t);
        return Stack(
          clipBehavior: Clip.none,
          children: [
            Positioned.fill(
              child: CustomPaint(
                painter: _RipplePainter(t: t, presses: _presses, ring: ring),
              ),
            ),
            // The fingertip on the middle of the box.
            Positioned(
              left: box / 2 - finger * 0.42,
              top: box / 2 - finger * 0.1 + 6 * down,
              child: Transform.scale(
                scale: 1 - 0.12 * down,
                child: const Icon(
                  Icons.touch_app,
                  size: finger,
                  color: Colors.white,
                  shadows: [Shadow(color: Color(0xCC000000), blurRadius: 12)],
                ),
              ),
            ),
            if (twice)
              Positioned(
                left: box / 2 + 22,
                top: box / 2 + 4,
                child: Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 7,
                    vertical: 2,
                  ),
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(10),
                    color: AppColors.action,
                    boxShadow: const [
                      BoxShadow(color: Color(0x88000000), blurRadius: 8),
                    ],
                  ),
                  child: Text(
                    '2×',
                    textDirection: TextDirection.ltr,
                    style: TextStyle(
                      fontFamily: AppFonts.sans,
                      fontSize: 13,
                      fontWeight: FontWeight.w800,
                      color: AppColors.onAction,
                    ),
                  ),
                ),
              ),
          ],
        );
      },
    );
  }
}

/// The ripples of [_TapHint]'s presses, each spreading out from the middle
/// and fading as it goes.
class _RipplePainter extends CustomPainter {
  _RipplePainter({required this.t, required this.presses, required this.ring});

  final double t;
  final List<double> presses;
  final Color ring;

  /// How much of a round a ripple takes to spread out and fade.
  static const _spread = 0.4;

  @override
  void paint(Canvas canvas, Size size) {
    final centre = size.center(Offset.zero);
    for (final at in presses) {
      final r = (t - at) / _spread;
      if (r < 0 || r > 1) continue;
      canvas.drawCircle(
        centre,
        8 + 44 * r,
        Paint()
          ..style = PaintingStyle.stroke
          ..strokeWidth = 3 * (1 - r) + 1
          ..color = ring.withValues(alpha: 0.95 * (1 - r)),
      );
    }
  }

  @override
  bool shouldRepaint(_RipplePainter old) =>
      old.t != t || old.ring != ring || old.presses != presses;
}

/// The languages the member may have the tour in, each named in itself
/// and asking, in itself, for a choice, so every member can read their own.
/// Picking one switches the whole app to it and moves on to the welcome.
class _LanguagePicker extends StatefulWidget {
  const _LanguagePicker({required this.languages, required this.onPicked});

  final LanguageController languages;
  final VoidCallback onPicked;

  @override
  State<_LanguagePicker> createState() => _LanguagePickerState();
}

class _LanguagePickerState extends State<_LanguagePicker> {
  AppLanguage? _switching;
  String? _failure;

  Future<void> _pick(AppLanguage language) async {
    if (_switching != null) return;
    HapticFeedback.selectionClick();
    setState(() {
      _switching = language;
      _failure = null;
    });
    try {
      await widget.languages.choose(language);
      if (mounted) widget.onPicked();
    } catch (error) {
      // Switched back by the controller; say why, in the language it is
      // back in.
      if (!mounted) return;
      final l = context.l10n;
      setState(
        () => _failure = l.languageChangeFailed(describeFailure(l, error)),
      );
    } finally {
      if (mounted) setState(() => _switching = null);
    }
  }

  @override
  Widget build(BuildContext context) {
    final current = widget.languages.current;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (final language in widget.languages.available) ...[
          _LanguageOption(
            key: ValueKey('tour-language-${language.code}'),
            language: language,
            selected: language == current,
            switching: language == _switching,
            onTap: () => _pick(language),
          ),
          const SizedBox(height: 8),
        ],
        if (_failure case final failure?)
          Text(
            failure,
            style: TextStyle(
              fontFamily: AppFonts.sans,
              fontSize: 13,
              color: AppColors.error,
            ),
          ),
      ],
    );
  }
}

class _LanguageOption extends StatelessWidget {
  const _LanguageOption({
    super.key,
    required this.language,
    required this.selected,
    required this.switching,
    required this.onTap,
  });

  final AppLanguage language;
  final bool selected;
  final bool switching;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final own = lookupAppLocalizations(language.locale);
    return Tappable(
      label: language.nativeName,
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
        decoration: BoxDecoration(
          color: selected
              ? AppColors.primary.withValues(alpha: 0.12)
              : AppColors.surfaceContainer,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(
            color: selected
                ? AppColors.primary.withValues(alpha: 0.7)
                : AppColors.surfaceContainerHigh,
          ),
        ),
        // In its own direction, whatever the app is in.
        child: Directionality(
          textDirection: language.isRightToLeft
              ? TextDirection.rtl
              : TextDirection.ltr,
          child: Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      language.nativeName,
                      style: TextStyle(
                        fontFamily: AppFonts.sans,
                        fontSize: 15,
                        fontWeight: FontWeight.w700,
                        color: AppColors.onSurface,
                      ),
                    ),
                    Text(
                      own.tourLanguageTitle,
                      style: TextStyle(
                        fontFamily: AppFonts.sans,
                        fontSize: 12,
                        color: AppColors.onSurfaceVariant,
                      ),
                    ),
                  ],
                ),
              ),
              if (switching)
                SizedBox.square(
                  dimension: 18,
                  child: CircularProgressIndicator(
                    strokeWidth: 2,
                    color: AppColors.primary,
                  ),
                )
              else if (selected)
                Icon(Icons.check_circle, size: 20, color: AppColors.action),
            ],
          ),
        ),
      ),
    );
  }
}

class _PrimaryButton extends StatelessWidget {
  const _PrimaryButton({super.key, required this.label, required this.onTap});

  final String label;

  /// Null while the way on is locked: the button shows, greyed, with a
  /// padlock, and does nothing.
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final enabled = onTap != null;
    final ink = enabled ? AppColors.onAction : AppColors.onSurfaceVariant;
    return Tappable(
      label: label,
      onTap: onTap,
      child: Container(
        height: 42,
        padding: const EdgeInsets.symmetric(horizontal: 18),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(21),
          // The flat gold of OPEN DASHBOARD.
          color: enabled ? AppColors.action : AppColors.surfaceContainerHigh,
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              label,
              style: TextStyle(
                fontFamily: AppFonts.sans,
                fontSize: 13,
                fontWeight: FontWeight.w800,
                letterSpacing: tracking(1.4),
                color: ink,
              ),
            ),
            const SizedBox(width: 8),
            Icon(
              enabled ? Icons.arrow_forward : Icons.lock_outline,
              size: 18,
              color: ink,
            ),
          ],
        ),
      ),
    );
  }
}
