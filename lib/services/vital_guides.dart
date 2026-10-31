import 'dart:async';

import 'package:flutter/widgets.dart';

import '../data/stable_repository.dart';
import '../data/stable_update.dart';
import '../models/vital_guide.dart';
import 'auth_service.dart';

/// The four vitals' goals and sources as HCS has them, for the dashboard's
/// "why this goal" sheets. Read when the member signs in, and again the
/// moment an admin changes them, so a sheet open at the time shows the new
/// sources at once. Until it has them (offline, say), the sheets show the
/// sources the app was built with.
class VitalGuides extends ChangeNotifier {
  VitalGuides({required this.repository, required this.auth});

  final StableRepository repository;
  final AuthService auth;

  final _subscriptions = <StreamSubscription<Object?>>[];
  Map<String, VitalGuide> _guides = const {};
  int _generation = 0;
  bool _signedIn = false;
  bool _disposed = false;

  /// [vital]'s goal and sources (`hydration`, `nutrition`, `activity`,
  /// `care`); null until they have been read.
  VitalGuide? of(String vital) => _guides[vital];

  void start() {
    _subscriptions
      ..add(
        auth.member.listen((_) {
          _signedIn = true;
          refresh();
        }),
      )
      ..add(
        auth.sessionEnded.listen((_) {
          _signedIn = false;
          _generation++;
        }),
      )
      ..add(
        repository.updates
            .where((update) => update.touchesVitals)
            .listen((_) => refresh()),
      );
  }

  /// Reads them again; a failure keeps what was there.
  Future<void> refresh() async {
    if (!_signedIn) return;
    final generation = ++_generation;
    try {
      final guides = await repository.vitalGuides();
      if (_disposed || generation != _generation) return;
      _guides = {for (final guide in guides) guide.vital: guide};
      notifyListeners();
    } catch (_) {
      // Offline: the sheets keep the last ones, or the app's own.
    }
  }

  @override
  void dispose() {
    _disposed = true;
    for (final subscription in _subscriptions) {
      subscription.cancel();
    }
    super.dispose();
  }
}

/// Puts the [VitalGuides] where the dashboard's sheets can find them.
class VitalGuidesScope extends InheritedNotifier<VitalGuides> {
  const VitalGuidesScope({
    super.key,
    required VitalGuides guides,
    required super.child,
  }) : super(notifier: guides);

  /// The guides, rebuilding [context] when they change; null outside the
  /// app (a sheet pumped on its own in a test).
  static VitalGuides? maybeOf(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<VitalGuidesScope>()?.notifier;
}
