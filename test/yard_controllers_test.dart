import 'package:flutter_test/flutter_test.dart';
import 'package:hcs_app/controllers/horse_roster.dart';
import 'package:hcs_app/controllers/yard_daylight.dart';
import 'package:hcs_app/controllers/yard_load.dart';
import 'package:hcs_app/models/horse.dart';
import 'package:hcs_app/theme/stable_look.dart';

import 'fixtures/fixture_horses.dart';
import 'fixtures/fixture_stable_repository.dart';

void main() {
  group('HorseRoster', () {
    test('reads the horses and puts the first at the front', () async {
      final roster = HorseRoster(FixtureStableRepository());

      expect(roster.horses, isNull);
      expect(roster.front, isNull);

      final change = await roster.refresh();

      expect(change, RosterChange.frontHorse);
      expect(roster.count, kFixtureHorses.length);
      expect(roster.front, kFixtureHorses.first);
      roster.dispose();
    });

    test('steps round the horses while the ring keeps counting', () async {
      final roster = HorseRoster(FixtureStableRepository());
      await roster.refresh();
      final count = roster.count;

      roster.step(-1);
      expect(roster.horseIndex, count - 1);
      expect(roster.turns, -1);

      roster.step(1);
      roster.step(1);
      expect(roster.horseIndex, 1);
      expect(roster.turns, 1);
      roster.dispose();
    });

    test('has nothing to step to with one horse', () async {
      final roster = HorseRoster(
        FixtureStableRepository(roster: [kFixtureHorses.first]),
      );
      await roster.refresh();

      roster.step(1);

      expect(roster.canStep, isFalse);
      expect(roster.turns, 0);
      roster.dispose();
    });

    test('keeps the horse in front in front when the list changes', () async {
      final repository = FixtureStableRepository();
      final roster = HorseRoster(repository);
      await roster.refresh();
      roster.step(1);
      final inFront = roster.front!;

      // An admin takes the first horse away: the one in front moves up a
      // place, and is still the one in front.
      repository.roster = kFixtureHorses.skip(1).toList();
      final change = await roster.refresh();

      expect(roster.front, inFront);
      expect(roster.horseIndex, 0);
      expect(change, RosterChange.none);
      roster.dispose();
    });

    test('says when the front horse is taken away or recoloured', () async {
      final repository = FixtureStableRepository();
      final roster = HorseRoster(repository);
      await roster.refresh();

      repository.roster = kFixtureHorses.skip(1).toList();
      expect(await roster.refresh(), RosterChange.frontHorse);

      final front = roster.front!;
      repository.roster = [
        Horse(
          id: front.id,
          name: front.name,
          breed: front.breed,
          age: front.age,
          height: front.height,
          discipline: front.discipline,
          coat: 'Another',
          coatPreset: HorseCoat.black,
          lineage: front.lineage,
        ),
        ...repository.roster.skip(1),
      ];
      expect(await roster.refresh(), RosterChange.frontCoat);

      repository.roster = [];
      expect(await roster.refresh(), RosterChange.frontHorse);
      expect(roster.front, isNull);
      expect(roster.shownBay, 0);
      roster.dispose();
    });

    test('only an empty yard says why the horses could not be read', () async {
      final repository = _FailingRepository();
      final roster = HorseRoster(repository);

      expect(await roster.refresh(), RosterChange.unreadable);
      expect(roster.error, isNotNull);

      repository.failing = false;
      expect(await roster.refresh(), RosterChange.frontHorse);
      expect(roster.error, isNull);

      repository.failing = true;
      expect(await roster.refresh(), RosterChange.none);
      expect(roster.error, isNull);
      expect(roster.horses, isNotEmpty);
      roster.dispose();
    });
  });

  group('YardLoad', () {
    testWidgets('gives up on a yard that stops loading, until retried', (
      tester,
    ) async {
      final load = YardLoad();
      var changes = 0;
      load.addListener(() => changes++);

      await tester.pump(YardLoad.stallTimeout);
      expect(load.failed, isTrue);
      expect(load.settled, isTrue);

      load.retry();
      expect(load.failed, isFalse);
      expect(load.attempt, 1);
      expect(load.progress, 0);

      load.loaded();
      expect(load.ready, isTrue);
      expect(changes, 3);
      load.dispose();
    });

    testWidgets('progress keeps the watchdog from firing', (tester) async {
      final load = YardLoad();

      await tester.pump(YardLoad.stallTimeout - const Duration(seconds: 1));
      load.progressed(0.5);
      await tester.pump(YardLoad.stallTimeout - const Duration(seconds: 1));

      expect(load.failed, isFalse);
      expect(load.progress, 0.5);
      load.dispose();
    });

    testWidgets('a loaded yard cannot fail, and a stale error is ignored', (
      tester,
    ) async {
      final load = YardLoad()..loaded();

      load.fail();
      await tester.pump(YardLoad.stallTimeout * 2);

      expect(load.failed, isFalse);
      expect(load.ready, isTrue);
      load.dispose();
    });
  });

  group('YardDaylight', () {
    testWidgets('fades to the other light when the clock crosses into it', (
      tester,
    ) async {
      var now = DateTime(2026, 10, 3, 18, 59);
      final changes = <StableTime>[];
      final daylight = YardDaylight(
        vsync: tester,
        now: () => now,
        onChanged: changes.add,
      );

      expect(daylight.time, StableTime.day);
      expect(daylight.animation.value, 1);

      now = DateTime(2026, 10, 3, 19, 1);
      await tester.pump(YardDaylight.checkEvery);
      expect(changes, [StableTime.night]);

      await tester.pump(YardDaylight.fade);
      expect(daylight.animation.value, 0);

      // Looking again at the same hour changes nothing.
      daylight.sync();
      expect(changes, hasLength(1));
      daylight.dispose();
    });
  });
}

/// A stable whose horses can be made unreadable.
class _FailingRepository extends FixtureStableRepository {
  bool failing = true;

  @override
  Future<List<Horse>> horses() async {
    if (failing) throw Exception('offline');
    return super.horses();
  }
}
