import '../models/horse.dart';
import '../models/horse_day.dart';
import '../models/horse_report.dart';
import 'demo/demo_folio.dart';
import 'demo/demo_horse_day.dart';
import 'demo/demo_stalls.dart';
import 'stable_repository.dart';

/// The placeholder stable, until the club's API exists: the roster in
/// [kMemberStalls], and the same day and folio for every horse.
class DemoStableRepository implements StableRepository {
  const DemoStableRepository();

  @override
  List<Stall> get stalls => kMemberStalls;

  @override
  HorseDay dayFor(Stall stall) => kDemoHorseDay;

  @override
  List<DailyReport> folioFor(Stall stall, {required DateTime today}) =>
      demoFolio(today);
}
