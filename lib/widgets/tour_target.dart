import 'package:flutter/material.dart';

import '../services/app_tour.dart';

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

class TourTargetState extends State<TourTarget> implements TourSpot {
  final _box = GlobalKey();
  AppTour? _tour;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final tour = TourScope.find(context);
    if (tour == _tour) return;
    _tour?.unregister(widget.stop, this);
    _tour = tour?..register(widget.stop, this);
  }

  @override
  void didUpdateWidget(TourTarget oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.stop == widget.stop) return;
    _tour
      ?..unregister(oldWidget.stop, this)
      ..register(widget.stop, this);
  }

  @override
  void dispose() {
    _tour?.unregister(widget.stop, this);
    super.dispose();
  }

  RenderBox? get _renderBox {
    final box = _box.currentContext?.findRenderObject();
    return box is RenderBox && box.attached && box.hasSize ? box : null;
  }

  /// Whether this is on screen and settled: on the page on top, which is
  /// neither turning nor covered, and laid out.
  @override
  bool get available {
    if (!mounted || !_onSettledPage(context)) return false;
    final box = _renderBox;
    return box != null && !box.size.isEmpty;
  }

  /// Where this is drawn, in [ancestor]'s coordinates.
  @override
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
  @override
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

  @override
  bool get canPress => widget.onActivate != null;

  @override
  bool get ready => widget.ready;

  /// Does for the member what tapping this would.
  @override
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

class TourPendingState extends State<TourPending>
    implements TourPendingSpot {
  AppTour? _tour;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final tour = TourScope.find(context);
    if (tour == _tour) return;
    _tour?.release(this);
    _tour = tour?..hold(this);
  }

  @override
  void dispose() {
    _tour?.release(this);
    super.dispose();
  }

  /// Whether the page this is on is the one the member is looking at.
  @override
  bool get available => mounted && _onSettledPage(context);

  @override
  TourPage get page => widget.page;

  @override
  Widget build(BuildContext context) => widget.child;
}
