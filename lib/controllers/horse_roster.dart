import 'package:flutter/foundation.dart';

import '../data/stable_repository.dart';
import '../models/horse.dart';

/// What a [HorseRoster.refresh] changed in what the yard shows.
enum RosterChange {
  /// The horse in front is the same horse in the same coat, or the horses
  /// could not be read and there is already a list to go on with.
  none,

  /// The horses could not be read and there is nothing yet to show.
  unreadable,

  /// A different horse (or none) is now in front.
  frontHorse,

  /// The horse in front is the same one in a new coat.
  frontCoat,
}

/// The member's horses and which of them is at the front of the ring.
///
/// The ring always has six bays; the member has however many horses HCS has
/// given them. So the ring is a carousel: [turns] counts the bays stepped
/// past, unwrapped, because stepping on from bay 6 to bay 1 has to carry on
/// forwards to a full turn rather than winding 300° backwards, and
/// [horseIndex] counts the same steps round the member's horses instead.
class HorseRoster extends ChangeNotifier {
  HorseRoster(this._repository);

  final StableRepository _repository;

  List<Horse>? _horses;
  Object? _error;
  int _horseIndex = 0;
  int _turns = 0;
  bool _disposed = false;

  /// The member's horses, in ring order; null until first read.
  List<Horse>? get horses => _horses;

  /// How many horses the member has, none until they are read.
  int get count => _horses?.length ?? 0;

  /// Why the horses could not be read, while there are none to show.
  Object? get error => _error;

  /// Which of [horses] is at the front.
  int get horseIndex => _horseIndex;

  /// Unwrapped bay count — may run negative or past [RingBay.count].
  int get turns => _turns;

  /// The member's horse in the bay in front; null when they have none (or
  /// they have not been read yet).
  Horse? get front {
    final horses = _horses;
    if (horses == null || horses.isEmpty) return null;
    return horses[_horseIndex];
  }

  /// The bay on the camera's mark.
  RingBay get bay => RingBay.afterTurns(_turns);

  /// The bay whose horse belongs in the yard: the front one, or 0 — none —
  /// when there is no horse to show.
  int get shownBay => front == null ? 0 : bay.number;

  /// How far round the ring has to stand for the selected bay to be the one on
  /// the camera's mark, in degrees. Negative because the bays are numbered the
  /// way the ring has to turn *back* to bring the next one forward, and
  /// unwrapped because [turns] is.
  double get ringTurn => -_turns * RingBay.degreesApart;

  /// Whether there is another horse to step to.
  bool get canStep => count >= 2;

  /// Reads the member's horses, keeping the one in front in front if it is
  /// still theirs, and says what that changed.
  Future<RosterChange> refresh() async {
    final List<Horse> horses;
    try {
      horses = await _repository.horses();
    } catch (error) {
      if (_disposed) return RosterChange.none;
      // Keep showing what was read before; only an empty yard says why.
      if (_horses != null) return RosterChange.none;
      _error = error;
      notifyListeners();
      return RosterChange.unreadable;
    }
    if (_disposed) return RosterChange.none;

    final before = front;
    final at = before == null
        ? -1
        : horses.indexWhere((horse) => horse.id == before.id);
    _horses = horses;
    _error = null;
    _horseIndex = horses.isEmpty
        ? 0
        : at >= 0
        ? at
        : _horseIndex.clamp(0, horses.length - 1);
    notifyListeners();

    final now = front;
    if (now?.id != before?.id) return RosterChange.frontHorse;
    if (now != null && now.coatPreset != before?.coatPreset) {
      return RosterChange.frontCoat;
    }
    return RosterChange.none;
  }

  /// Steps [delta] horses (and bays) on, round the horses.
  void step(int delta) {
    if (!canStep) return;
    _turns += delta;
    _horseIndex = (_horseIndex + delta) % count;
    notifyListeners();
  }

  @override
  void dispose() {
    _disposed = true;
    super.dispose();
  }
}
