import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_3d_controller/flutter_3d_controller.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:hcs_app/data/stable_update.dart';
import 'package:hcs_app/models/horse.dart';
import 'package:hcs_app/screens/horse_dashboard_screen.dart';
import 'package:hcs_app/screens/horse_reports_screen.dart';
import 'package:hcs_app/screens/horse_selection_screen.dart';

import 'fixtures/fixture_app.dart';
import 'fixtures/fixture_horses.dart';
import 'fixtures/fixture_stable_repository.dart';

/// Stands in for [Flutter3DViewer], which cannot build under `flutter_test`
/// because no `InAppWebViewPlatform` implementation is registered there.
///
/// It reproduces the one behaviour the screen depends on: the real viewer
/// flips `controller.onModelLoaded` before invoking `onLoad`, and without
/// that flag every controller call throws instead of quietly no-opping.
class _FakeStableViewer extends StatefulWidget {
  const _FakeStableViewer({required this.controller, required this.onLoad});

  final Flutter3DController controller;
  final void Function(String modelAddress) onLoad;

  @override
  State<_FakeStableViewer> createState() => _FakeStableViewerState();
}

class _FakeStableViewerState extends State<_FakeStableViewer> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      widget.controller.onModelLoaded.value = true;
      widget.onLoad('fake://horse_stable_ring.glb');
    });
  }

  @override
  Widget build(BuildContext context) {
    // The real viewer swallows drags on the stage and orbits the camera with
    // them; nothing here needs to stand in for that, so this only has to fill
    // the stage.
    return const SizedBox.expand();
  }
}

/// The real fonts, for the screens past the stable, which are laid out for
/// them rather than for the test font's wide boxes.
Future<void> _loadFonts() async {
  final manifest = json.decode(
    await rootBundle.loadString('FontManifest.json'),
  ) as List<dynamic>;
  for (final family in manifest.cast<Map<String, dynamic>>()) {
    final loader = FontLoader(family['family'] as String);
    for (final font in (family['fonts'] as List).cast<Map<String, dynamic>>()) {
      loader.addFont(rootBundle.load(font['asset'] as String));
    }
    await loader.load();
  }
}

/// Opens the stable on [repository], by default the six fixture horses.
Future<FixtureStableRepository> pumpStable(
  WidgetTester tester, {
  FixtureStableRepository? repository,
}) async {
  tester.view.physicalSize = const Size(390 * 3, 844 * 3);
  tester.view.devicePixelRatio = 3;
  addTearDown(tester.view.reset);

  final stable = repository ?? FixtureStableRepository();
  await tester.pumpWidget(
    MaterialApp(
      onGenerateRoute: fixtureRouter(repository: stable).onGenerateRoute,
      home: HorseSelectionScreen(
        repository: stable,
        viewerBuilder: (
          context, {
          required controller,
          required onLoad,
          required onProgress,
        }) => _FakeStableViewer(controller: controller, onLoad: onLoad),
      ),
    ),
  );
  await tester.pumpAndSettle();
  return stable;
}

/// A seventh horse, for a member with more horses than the ring has bays.
const _zephyr = Horse(
  id: 'zephyr',
  name: 'Zephyr',
  breed: 'Akhal-Teke',
  age: 4,
  height: 15.3,
  discipline: 'Flat Racing',
  coat: 'Golden dun',
  coatPreset: HorseCoat.chestnut,
  lineage: 'Gelishikli',
  status: HorseStatus.training,
  stallCode: '07',
);

/// The dashboard's camera never stops moving, so it cannot settle.
Future<void> _pumpABit(WidgetTester tester) async {
  for (var i = 0; i < 10; i++) {
    await tester.pump(const Duration(milliseconds: 100));
  }
}

void main() {
  testWidgets('opens on the first bay', (WidgetTester tester) async {
    await pumpStable(tester);

    expect(find.text('BAY 01'), findsOneWidget);
    expect(find.text('Obsidian Crown'), findsOneWidget);
    expect(find.text('ENTER STALL'), findsOneWidget);
  });

  testWidgets('the right chevron turns the ring to the next bay', (
    WidgetTester tester,
  ) async {
    await pumpStable(tester);

    await tester.tap(find.byIcon(Icons.chevron_right));
    await tester.pumpAndSettle();

    expect(find.text('BAY 02'), findsOneWidget);
    expect(find.text('Saffron'), findsOneWidget);
    expect(find.text('Obsidian Crown'), findsNothing);
  });

  testWidgets('re-centring leaves the selected bay alone', (
    WidgetTester tester,
  ) async {
    await pumpStable(tester);

    await tester.tap(find.byIcon(Icons.chevron_right));
    await tester.pumpAndSettle();
    await tester.tap(find.byIcon(Icons.filter_center_focus));
    await tester.pumpAndSettle();

    expect(find.text('BAY 02'), findsOneWidget);
  });

  testWidgets('stepping back from the first bay wraps to the last one', (
    WidgetTester tester,
  ) async {
    await pumpStable(tester);

    await tester.tap(find.byIcon(Icons.chevron_left));
    await tester.pumpAndSettle();

    expect(find.text('BAY 06'), findsOneWidget);
    expect(find.text('Qasim'), findsOneWidget);
  });

  testWidgets('a full turn of the ring returns to the starting bay', (
    WidgetTester tester,
  ) async {
    await pumpStable(tester);

    for (var i = 0; i < 6; i++) {
      await tester.tap(find.byIcon(Icons.chevron_right));
      await tester.pumpAndSettle();
    }

    expect(find.text('BAY 01'), findsOneWidget);
    expect(find.text('Obsidian Crown'), findsOneWidget);
  });

  testWidgets('ENTER STALL opens the horse dashboard, and home returns', (
    WidgetTester tester,
  ) async {
    await pumpStable(tester);

    await tester.tap(find.text('ENTER STALL'));
    // The dashboard's camera never stops moving, so it cannot settle.
    for (var i = 0; i < 10; i++) {
      await tester.pump(const Duration(milliseconds: 100));
    }
    expect(find.byType(HorseDashboardScreen), findsOneWidget);
    expect(find.text('OBSIDIAN CROWN'), findsOneWidget);

    await tester.tap(find.bySemanticsLabel('Home tab').last);
    for (var i = 0; i < 10; i++) {
      await tester.pump(const Duration(milliseconds: 100));
    }
    expect(find.byType(HorseDashboardScreen), findsNothing);
    expect(find.text('Obsidian Crown'), findsOneWidget);
  });

  group("the member's own horses", () {
    testWidgets('a member with no horses sees an empty yard', (tester) async {
      await pumpStable(
        tester,
        repository: FixtureStableRepository(roster: const []),
      );

      expect(find.text('No horses yet'), findsOneWidget);
      expect(find.text('ENTER STALL'), findsNothing);
      expect(find.byIcon(Icons.chevron_right), findsNothing);
    });

    testWidgets('a member with one horse has nothing to step to', (
      tester,
    ) async {
      await pumpStable(
        tester,
        repository: FixtureStableRepository(roster: [kFixtureHorses[4]]),
      );

      expect(find.text('Marzouk'), findsOneWidget);
      expect(find.text('ENTER STALL'), findsOneWidget);
      expect(find.byIcon(Icons.chevron_left), findsNothing);
      expect(find.byIcon(Icons.chevron_right), findsNothing);
    });

    testWidgets('more horses than bays all come round, then wrap', (
      tester,
    ) async {
      await pumpStable(
        tester,
        repository: FixtureStableRepository(
          roster: [...kFixtureHorses, _zephyr],
        ),
      );

      for (var i = 0; i < 6; i++) {
        await tester.tap(find.byIcon(Icons.chevron_right));
        await tester.pumpAndSettle();
      }
      expect(find.text('Zephyr'), findsOneWidget);
      expect(find.text('BAY 07'), findsOneWidget);

      await tester.tap(find.byIcon(Icons.chevron_right));
      await tester.pumpAndSettle();
      expect(find.text('Obsidian Crown'), findsOneWidget);
    });

    testWidgets('a horse the club assigns walks in without a reload', (
      tester,
    ) async {
      final stable = await pumpStable(
        tester,
        repository: FixtureStableRepository(roster: const []),
      );
      expect(find.text('No horses yet'), findsOneWidget);

      stable
        ..roster = [kFixtureHorses[1]]
        ..push(const HorsesChanged());
      await tester.pumpAndSettle();

      expect(find.text('Saffron'), findsOneWidget);
      expect(find.text('ENTER STALL'), findsOneWidget);
    });

    testWidgets('the horse in front stays in front when the list changes', (
      tester,
    ) async {
      final stable = await pumpStable(tester);
      await tester.tap(find.byIcon(Icons.chevron_right));
      await tester.pumpAndSettle();
      expect(find.text('Saffron'), findsOneWidget);

      // The club takes the first horse away; Saffron moves up the list.
      stable
        ..roster = kFixtureHorses.skip(1).toList()
        ..push(const HorsesChanged());
      await tester.pumpAndSettle();

      expect(find.text('Saffron'), findsOneWidget);
    });

    testWidgets('a member whose horse is taken away is brought back out', (
      tester,
    ) async {
      final stable = await pumpStable(tester);
      await tester.tap(find.text('ENTER STALL'));
      await _pumpABit(tester);
      expect(find.byType(HorseDashboardScreen), findsOneWidget);

      stable
        ..roster = kFixtureHorses.skip(1).toList()
        ..push(const HorsesChanged());
      await _pumpABit(tester);

      expect(find.byType(HorseDashboardScreen), findsNothing);
      expect(find.text('That horse is no longer in your stable.'), findsOneWidget);
      expect(find.text('Saffron'), findsOneWidget);
    });
  });

  group('bottom bar', () {
    setUpAll(_loadFonts);

    testWidgets('moves between reports, dashboard and home', (
      WidgetTester tester,
    ) async {
      await pumpStable(tester);
      // The dashboard's camera never stops moving, so it cannot settle.
      Future<void> pumpABit() async {
        for (var i = 0; i < 10; i++) {
          await tester.pump(const Duration(milliseconds: 100));
        }
      }

      await tester.tap(find.bySemanticsLabel('Reports tab'));
      await pumpABit();
      expect(find.byType(HorseReportsScreen), findsOneWidget);

      await tester.tap(find.bySemanticsLabel('Dashboard tab').last);
      await pumpABit();
      expect(find.byType(HorseReportsScreen), findsNothing);
      expect(find.text('OBSIDIAN CROWN'), findsOneWidget);

      await tester.tap(find.bySemanticsLabel('Reports tab').last);
      await pumpABit();
      await tester.tap(find.bySemanticsLabel('Home tab').last);
      await pumpABit();
      expect(find.byType(HorseReportsScreen), findsNothing);
      expect(find.byType(HorseDashboardScreen), findsNothing);
      expect(find.text('Obsidian Crown'), findsOneWidget);
    });

    testWidgets('stays in place while the pages change under it', (
      WidgetTester tester,
    ) async {
      await pumpStable(tester);
      // The only home icon on screen, whichever page (or flight) it is in.
      final home = find.byWidgetPredicate(
        (w) =>
            w is Icon &&
            (w.icon == Icons.warehouse_outlined || w.icon == Icons.warehouse),
      );
      final resting = tester.getRect(home);

      Future<void> expectHeldThrough(String tab) async {
        await tester.tap(find.bySemanticsLabel(tab).last);
        for (var i = 0; i < 12; i++) {
          await tester.pump(const Duration(milliseconds: 50));
          expect(tester.getRect(home), resting, reason: 'mid-way to $tab');
        }
      }

      await expectHeldThrough('Dashboard tab');
      await expectHeldThrough('Reports tab');
      await expectHeldThrough('Dashboard tab');
      await expectHeldThrough('Home tab');
      await expectHeldThrough('Reports tab');
      await expectHeldThrough('Home tab');
    });
  });
}
