import '../models/horse.dart';
import '../models/horse_day.dart';
import '../models/horse_report.dart';

/// Where the screens get the member's stable from: the bays and their
/// horses, what each stall recorded today, and each horse's history.
///
/// The screens depend on this, not on where the data lives, so the club's
/// API can replace [DemoStableRepository] without any screen changing.
/// Reads are synchronous for now because the only source is in memory; a
/// networked source would make them asynchronous.
abstract interface class StableRepository {
  /// The member's bays, in ring order, [Stall.count] of them.
  List<Stall> get stalls;

  /// Everything the stall's sensors and cameras recorded about its horse
  /// today.
  HorseDay dayFor(Stall stall);

  /// The horse's daily reports, newest first, running back from [today].
  List<DailyReport> folioFor(Stall stall, {required DateTime today});
}
