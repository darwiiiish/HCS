import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_3d_controller/flutter_3d_controller.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:hcs_app/navigation/app_router.dart';
import 'package:hcs_app/screens/horse_dashboard_screen.dart';
import 'package:hcs_app/screens/horse_reports_screen.dart';
import 'package:hcs_app/screens/horse_selection_screen.dart';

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

Future<void> pumpStable(WidgetTester tester) async {
  tester.view.physicalSize = const Size(390 * 3, 844 * 3);
  tester.view.devicePixelRatio = 3;
  addTearDown(tester.view.reset);

  await tester.pumpWidget(
    MaterialApp(
      onGenerateRoute: const AppRouter().onGenerateRoute,
      home: HorseSelectionScreen(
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
