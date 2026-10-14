import 'dart:async';

import 'package:hcs_app/data/stable_repository.dart';
import 'package:hcs_app/data/stable_update.dart';
import 'package:hcs_app/models/camera_stream.dart';
import 'package:hcs_app/models/horse.dart';
import 'package:hcs_app/models/horse_day.dart';
import 'package:hcs_app/models/horse_report.dart';

import 'fixture_folio.dart';
import 'fixture_horse_day.dart';
import 'fixture_horses.dart';

/// A stable that answers at once from the fixtures: [roster] (by default
/// [kFixtureHorses]), and the same day and folio for every horse. Tests
/// change [horses] and [push] updates to act as the club.
class FixtureStableRepository implements StableRepository {
  FixtureStableRepository({
    this.roster = kFixtureHorses,
    DateTime Function()? today,
  }) : _today = today ?? DateTime.now;

  /// The member's horses; change it as an admin at the club would, then
  /// [push] [HorsesChanged].
  List<Horse> roster;
  final DateTime Function() _today;
  final _updates = StreamController<StableUpdate>.broadcast();

  /// How many times each kind of read was made, for tests of refetching.
  int horseReads = 0;
  int dayReads = 0;
  int folioReads = 0;
  int cameraReads = 0;

  /// Acts as the club pushing [update].
  void push(StableUpdate update) => _updates.add(update);

  @override
  Future<Uri> recordingFor(Horse horse, String clip) async =>
      Uri.parse('https://example.test/recordings/$clip');

  @override
  Future<List<Horse>> horses() async {
    horseReads++;
    return roster;
  }

  @override
  Future<HorseDay> dayFor(Horse horse) async {
    dayReads++;
    return kFixtureHorseDay;
  }

  /// The stall cameras, none by default: tests have no relay to play from.
  List<CameraStream> cameras = const [];

  @override
  Future<List<CameraStream>> camerasFor(Horse horse) async {
    cameraReads++;
    return cameras;
  }

  @override
  Future<List<DailyReport>> folioFor(Horse horse) async {
    folioReads++;
    return fixtureFolio(_today());
  }

  @override
  Stream<StableUpdate> get updates => _updates.stream;
}
