import 'dart:async';

import 'package:flutter/material.dart';

import '../models/horse_tap_streak.dart';
import 'app_preferences.dart';

/// The page of the app a stop of the tour is on; [menu] is the member menu
/// open over the stable.
enum TourPage { stable, dashboard, reports, report, menu }

/// A mark the icon fonts do not have, drawn for the stops that are about
/// the horse and its stable: the horse itself, lying down, neighing, and its
/// shoe (the dashboard tab's icon).
enum TourGlyph { horse, horseLying, horseNeighing, horseshoe }

/// The stops of the Academy's tour, in the order it walks the member through
/// the app: around the stable yard, into a horse's dashboard, on to its
/// reports and into one of them, back home, and through the menu.
///
/// A member allowed more than one language is first asked which the tour
/// is to be in ([language]), the first time they have it.
///
/// Every stop but those three lights up a real part of a page,
/// marked out on it with a [TourTarget]. An [action] stop is passed by doing
/// it — tapping the button that takes the member to the next page — rather
/// than with NEXT, so the member finds their own way through.
///
/// Each has a mark from the stable world where one fits ([glyph], or a
/// stable [icon]: the barn, hay, the record book, a rosette); a stop that
/// lights a particular control keeps that control's own icon, so the card
/// shows what is lit.
enum TourStop {
  language(TourPage.stable, Icons.translate),
  welcome.drawn(TourPage.stable, TourGlyph.horse),
  stage(TourPage.stable, Icons.warehouse_outlined, tryIt: true),
  card.drawn(TourPage.stable, TourGlyph.horse),
  translator.drawn(TourPage.stable, TourGlyph.horseNeighing),
  sound(TourPage.stable, Icons.volume_up_outlined),
  enter.drawn(TourPage.stable, TourGlyph.horseshoe, action: true),
  camera(TourPage.dashboard, Icons.videocam_outlined),
  wellness.drawn(TourPage.dashboard, TourGlyph.horse),
  vitals(TourPage.dashboard, Icons.grass),
  behaviour.drawn(TourPage.dashboard, TourGlyph.horseLying),
  reportsTab(TourPage.dashboard, Icons.history_edu_outlined, action: true),
  mean(TourPage.reports, Icons.insights),
  calendar(TourPage.reports, Icons.calendar_today),
  feed(TourPage.reports, Icons.history_edu_outlined, action: true),
  reportDay(TourPage.report, Icons.nightlight_outlined),
  reportVitality.drawn(TourPage.report, TourGlyph.horse),
  reportPillars(TourPage.report, Icons.grass),
  reportMoments(TourPage.report, Icons.videocam_outlined),
  reportShare(TourPage.report, Icons.ios_share),
  reportBack(TourPage.report, Icons.arrow_back, action: true),
  homeTab(TourPage.reports, Icons.warehouse_outlined, action: true),
  menu(TourPage.stable, Icons.menu, action: true),
  drawerProfile(TourPage.menu, Icons.person_outline),
  drawerAcademy(TourPage.menu, Icons.school_outlined),
  drawerLanguage(TourPage.menu, Icons.translate),
  drawerAppearance(TourPage.menu, Icons.contrast),
  drawerSupport(TourPage.menu, Icons.support_agent_outlined),
  drawerPrivacy(TourPage.menu, Icons.privacy_tip_outlined),
  drawerLogOut(TourPage.menu, Icons.logout),
  finish(TourPage.menu, Icons.military_tech_outlined);

  const TourStop(
    this.page,
    IconData this.icon, {
    this.action = false,
    this.tryIt = false,
  }) : glyph = null;

  const TourStop.drawn(this.page, TourGlyph this.glyph, {this.action = false})
    : icon = null,
      tryIt = false;

  final TourPage page;

  /// Its mark: an [icon], or else a drawn [glyph].
  final IconData? icon;
  final TourGlyph? glyph;

  /// Passed by tapping what is lit, which leads on to the next stop's part
  /// of the app.
  final bool action;

  /// What is lit can be played with while the stop is up. At [stage] that
  /// is the member's own horse, which they are set to tap once and then
  /// twice, quickly, to see both ways it answers; see [AppTour.practised].
  final bool tryIt;

  /// Whether the stop lights up part of a page, rather than standing in the
  /// middle of the screen as the language, the welcome and the send-off do.
  bool get spotlit => this != language && this != welcome && this != finish;

  /// The spotlit stops, which the member is told they are counting through.
  static final List<TourStop> steps = values.where((s) => s.spotlit).toList();
}

/// Runs the Academy's tour: which stop it is on, and where on the pages
/// each stop's [TourTarget] is.
///
/// One for the whole app, above the navigator, so the tour carries on from
/// page to page as the member moves through them.
class AppTour extends ChangeNotifier {
  int? _index;

  /// Where this run of the tour started: the language, or the welcome.
  int _first = 0;
  String _memberId = '';
  String _memberName = '';

  /// Who the tour is for, to greet by name.
  String get memberName => _memberName;
  final Map<TourStop, List<TourTargetState>> _targets = {};
  final List<TourPendingState> _pending = [];

  /// How long the tour stays at the stage once the horse has answered both
  /// ways, so the rear-up plays out and the member sees they have done it.
  static const practiceDoneHold = Duration(milliseconds: 2600);

  final Set<HorseTapReaction> _practised = {};

  /// Moves the tour on from the stage once the practice there is done.
  Timer? _moveOn;

  bool get running => _index != null;

  /// The ways the horse has answered the member's taps at [TourStop.stage]:
  /// a nudge for one tap, a rear-up for two quick ones.
  Set<HorseTapReaction> get practised => Set.unmodifiable(_practised);

  /// Whether the horse has answered both ways at [TourStop.stage].
  bool get practiceDone => _practised.length == HorseTapReaction.values.length;

  /// The stop the tour is on; null when it is not running.
  TourStop? get stop => switch (_index) {
    final i? => TourStop.values[i],
    null => null,
  };

  /// Starts the tour from the welcome, for the member signed in as
  /// [memberId], who counts as having seen it once it is over, and is
  /// greeted as [name]; with [chooseLanguage], first asks which language
  /// it is to be in.
  void start({
    required String memberId,
    required String name,
    bool chooseLanguage = false,
  }) {
    _memberId = memberId;
    _memberName = name;
    _first = (chooseLanguage ? TourStop.language : TourStop.welcome).index;
    _index = _first;
    _practised.clear();
    _holdOn();
    notifyListeners();
  }

  /// The horse at the front answered a tap of the member's with [reaction].
  /// At [TourStop.stage] that ticks it off; once the horse has answered both
  /// ways, the tour carries on by itself after [practiceDoneHold].
  void horseAnswered(HorseTapReaction reaction) {
    if (stop != TourStop.stage || !_practised.add(reaction)) return;
    notifyListeners();
    if (!practiceDone) return;
    _moveOn = Timer(practiceDoneHold, () {
      _moveOn = null;
      if (stop == TourStop.stage) next();
    });
  }

  /// Calls off the stage's moving on by itself: the member has moved first.
  void _holdOn() {
    _moveOn?.cancel();
    _moveOn = null;
  }

  void next() {
    final index = _index;
    if (index == null) return;
    _holdOn();
    if (index == TourStop.values.length - 1) return finish();
    _index = index + 1;
    notifyListeners();
  }

  /// Whether there is a stop to step back to on the page the member is on.
  /// Back never crosses to another page: the member walked there themselves.
  bool get canGoBack {
    final index = _index;
    if (index == null || index <= _first) return false;
    final previous = TourStop.values[index - 1];
    return previous.page == stop!.page &&
        !previous.action &&
        previous != TourStop.language;
  }

  void back() {
    if (!canGoBack) return;
    _holdOn();
    _index = _index! - 1;
    notifyListeners();
  }

  /// Moves on to [stop], skipping those in between.
  void jumpTo(TourStop stop) {
    if (!running) return;
    _holdOn();
    _index = stop.index;
    notifyListeners();
  }

  /// Ends the tour, finished or not, and remembers that the member has had
  /// it.
  void finish() {
    if (!running) return;
    _holdOn();
    _index = null;
    if (_memberId.isNotEmpty) AppPreferences.markAcademySeen(_memberId);
    notifyListeners();
  }

  /// Drops the tour without counting it as seen: the session it was for has
  /// ended.
  void cancel() {
    if (!running) return;
    _holdOn();
    _index = null;
    notifyListeners();
  }

  @override
  void dispose() {
    _holdOn();
    super.dispose();
  }

  void _register(TourStop stop, TourTargetState target) =>
      _targets.putIfAbsent(stop, () => []).add(target);

  void _unregister(TourStop stop, TourTargetState target) =>
      _targets[stop]?.remove(target);

  void _hold(TourPendingState pending) => _pending.add(pending);

  void _release(TourPendingState pending) => _pending.remove(pending);

  /// The page the member is looking at while it is still loading the parts
  /// the tour lights on it ([TourPending]); null once it has them, or when
  /// it has nothing to load.
  TourPage? get loadingPage {
    for (final pending in _pending.reversed) {
      if (pending.available) return pending.widget.page;
    }
    return null;
  }

  /// The first stop after [stop] that lights a part of [page]: where the
  /// tour picks up when the member arrives on [page], so none of its stops
  /// is passed by.
  TourStop? firstOnPageAfter(TourStop stop, TourPage page) {
    for (final later in TourStop.values.skip(stop.index + 1)) {
      if (later.spotlit && later.page == page) return later;
    }
    return null;
  }

  /// Where [stop] is on the page the member is looking at; null while it is
  /// not on screen — on another page, under a page turning, or not built.
  TourTargetState? target(TourStop stop) {
    for (final target in (_targets[stop] ?? const []).reversed) {
      if (target.available) return target;
    }
    return null;
  }

  /// The first stop after [stop] whose part of a page is on screen: where
  /// the tour carries on when the member has moved on from [stop]'s page,
  /// or when [stop] has nothing to show them (no horse to open, say).
  TourStop? nextOnScreenAfter(TourStop stop) {
    for (final later in TourStop.values.skip(stop.index + 1)) {
      if (later.spotlit && target(later) != null) return later;
    }
    return null;
  }
}

/// Hands the app's [AppTour] down to its pages.
class TourScope extends InheritedNotifier<AppTour> {
  const TourScope({super.key, required AppTour tour, required super.child})
    : super(notifier: tour);

  /// The tour, rebuilding [context] as it moves from stop to stop; null
  /// outside the app (a screen pumped on its own in a test).
  static AppTour? maybeOf(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<TourScope>()?.notifier;

  /// The tour, without rebuilding [context] as it moves.
  static AppTour? find(BuildContext context) =>
      context.getInheritedWidgetOfExactType<TourScope>()?.notifier;
}

/// Marks [child] as the part of the page the tour lights up at [stop].
class TourTarget extends StatefulWidget {
  const TourTarget({
    super.key,
    required this.stop,
    required this.child,
    this.onActivate,
    this.ready = true,
  });

  final TourStop stop;
  final Widget child;

  /// For a [TourStop.tryIt] stop, whether what is lit can be tried yet: the
  /// stage only once there is a horse standing in it to tap.
  final bool ready;

  /// What tapping [child] does, for an [TourStop.action] stop whose card
  /// offers to do it for the member.
  final VoidCallback? onActivate;

  @override
  State<TourTarget> createState() => TourTargetState();
}

class TourTargetState extends State<TourTarget> {
  final _box = GlobalKey();
  AppTour? _tour;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final tour = TourScope.find(context);
    if (tour == _tour) return;
    _tour?._unregister(widget.stop, this);
    _tour = tour?.._register(widget.stop, this);
  }

  @override
  void didUpdateWidget(TourTarget oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.stop == widget.stop) return;
    _tour
      ?.._unregister(oldWidget.stop, this)
      .._register(widget.stop, this);
  }

  @override
  void dispose() {
    _tour?._unregister(widget.stop, this);
    super.dispose();
  }

  RenderBox? get _renderBox {
    final box = _box.currentContext?.findRenderObject();
    return box is RenderBox && box.attached && box.hasSize ? box : null;
  }

  /// Whether this is on screen and settled: on the page on top, which is
  /// neither turning nor covered, and laid out.
  bool get available {
    if (!mounted || !_onSettledPage(context)) return false;
    final box = _renderBox;
    return box != null && !box.size.isEmpty;
  }

  /// Where this is drawn, in [ancestor]'s coordinates.
  Rect? rectIn(RenderBox ancestor) {
    final box = _renderBox;
    if (box == null) return null;
    return Rect.fromPoints(
      ancestor.globalToLocal(box.localToGlobal(Offset.zero)),
      ancestor.globalToLocal(
        box.localToGlobal(box.size.bottomRight(Offset.zero)),
      ),
    );
  }

  /// Scrolls this into view, if it is on a page that scrolls.
  void ensureVisible({required bool animate}) {
    final context = _box.currentContext;
    if (context == null) return;
    Scrollable.ensureVisible(
      context,
      alignment: 0.3,
      duration: animate ? const Duration(milliseconds: 450) : Duration.zero,
      curve: Curves.easeInOutCubic,
    );
  }

  bool get canPress => widget.onActivate != null;

  /// Does for the member what tapping this would.
  void press() => widget.onActivate?.call();

  @override
  Widget build(BuildContext context) =>
      KeyedSubtree(key: _box, child: widget.child);
}

/// Whether [context] is on the page on top, neither turning nor covered.
bool _onSettledPage(BuildContext context) {
  final route = ModalRoute.of(context);
  if (route == null || !route.isCurrent) return false;
  return (route.animation?.isCompleted ?? true) &&
      (route.secondaryAnimation?.isDismissed ?? true);
}

/// Marks [child], what a page shows while it loads, as standing in for the
/// parts of [page] the tour will light once it has loaded. While it is on
/// screen the tour waits for them, from the first of them, rather than
/// moving on to whatever the page already shows (the bar at its foot, say).
class TourPending extends StatefulWidget {
  const TourPending({super.key, required this.page, required this.child});

  final TourPage page;
  final Widget child;

  @override
  State<TourPending> createState() => TourPendingState();
}

class TourPendingState extends State<TourPending> {
  AppTour? _tour;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final tour = TourScope.find(context);
    if (tour == _tour) return;
    _tour?._release(this);
    _tour = tour?.._hold(this);
  }

  @override
  void dispose() {
    _tour?._release(this);
    super.dispose();
  }

  /// Whether the page this is on is the one the member is looking at.
  bool get available => mounted && _onSettledPage(context);

  @override
  Widget build(BuildContext context) => widget.child;
}
