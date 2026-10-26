import 'dart:async';

import 'package:flutter/widgets.dart';

import '../theme/stable_look.dart';

/// Which time of day the yard is lit for, kept by the phone's clock.
///
/// The clock is read every [checkEvery], and by [sync] when the app comes back
/// to the front. When it has crossed into the other time of day, [onChanged]
/// is told so the 3D scene can fade its lamps, and [animation] fades the
/// Flutter half of the yard over [fade]: 0 is night and 1 is day.
class YardDaylight {
  YardDaylight({
    required TickerProvider vsync,
    required this._now,
    required this.onChanged,
  }) {
    _time = stableTimeFor(_now());
    _fade = AnimationController(
      vsync: vsync,
      duration: fade,
      value: _time == StableTime.day ? 1 : 0,
    );
    _timer = Timer.periodic(checkEvery, (_) => sync());
  }

  /// How often the phone's clock is looked at to see whether the yard has
  /// crossed into another time of day. Once a minute puts the change within a
  /// minute of the hour, at no cost.
  static const Duration checkEvery = Duration(minutes: 1);

  /// How long the yard takes to go from one light to the other: long enough to
  /// read as the light changing, not as a switch being thrown.
  static const Duration fade = Duration(milliseconds: 1600);

  /// Told the new time of day when the clock crosses into it.
  final void Function(StableTime time) onChanged;

  final DateTime Function() _now;
  late StableTime _time;
  late final AnimationController _fade;
  Timer? _timer;
  bool _disposed = false;

  /// The time of day the yard is lit for now.
  StableTime get time => _time;

  /// How far along the fade to day the Flutter half of the yard is.
  Animation<double> get animation => _fade;

  /// Re-reads the clock and, if the yard has crossed into the other time of
  /// day, fades both halves of it there.
  void sync() {
    if (_disposed) return;
    final time = stableTimeFor(_now());
    if (time == _time) return;
    _time = time;
    onChanged(time);
    _fade.animateTo(time == StableTime.day ? 1 : 0);
  }

  void dispose() {
    _disposed = true;
    _timer?.cancel();
    _fade.dispose();
  }
}
