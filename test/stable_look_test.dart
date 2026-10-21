import 'package:flutter/material.dart';
import 'package:flutter_3d_controller/flutter_3d_controller.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hcs_app/l10n/app_localizations.dart';

import 'package:hcs_app/screens/horse_selection/stable_wordmark.dart';
import 'package:hcs_app/screens/horse_selection_screen.dart';
import 'package:hcs_app/theme/stable_look.dart';

import 'fixtures/fixture_app.dart';
import 'fixtures/fixture_stable_repository.dart';

/// Stands in for the WebView-backed viewer, and reports the model as loaded so
/// the loading overlay lifts and the screen can settle. See the same fake in
/// `horse_selection_test.dart`.
class _LoadedViewer extends StatefulWidget {
  const _LoadedViewer({required this.controller, required this.onLoad});

  final Flutter3DController controller;
  final void Function(String modelAddress) onLoad;

  @override
  State<_LoadedViewer> createState() => _LoadedViewerState();
}

class _LoadedViewerState extends State<_LoadedViewer> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      widget.controller.onModelLoaded.value = true;
      widget.onLoad('fake://horse_stable_ring.glb');
    });
  }

  @override
  Widget build(BuildContext context) => const SizedBox.expand();
}

void main() {
  testWidgets(
    'the stable wordmark keeps its size under the Arabic text scale',
    (tester) async {
      Future<Size> hcsAt(double scale) async {
        await tester.pumpWidget(
          MediaQuery(
            data: MediaQueryData(textScaler: TextScaler.linear(scale)),
            child: const Directionality(
              textDirection: TextDirection.rtl,
              child: Center(child: StableWordmark(compact: false)),
            ),
          ),
        );
        return tester.getSize(find.text('HCS'));
      }

      expect(await hcsAt(1.12), await hcsAt(1));
    },
  );

  group('stableTimeFor', () {
    test('is daylight from 06:00 up to 19:00', () {
      expect(stableTimeFor(DateTime(2026, 1, 1, 6, 0)), StableTime.day);
      expect(stableTimeFor(DateTime(2026, 1, 1, 12, 30)), StableTime.day);
      expect(stableTimeFor(DateTime(2026, 1, 1, 18, 59)), StableTime.day);
    });

    test('is night from 19:00 up to 06:00', () {
      expect(stableTimeFor(DateTime(2026, 1, 1, 19, 0)), StableTime.night);
      expect(stableTimeFor(DateTime(2026, 1, 1, 23, 59)), StableTime.night);
      expect(stableTimeFor(DateTime(2026, 1, 1, 0, 0)), StableTime.night);
      expect(stableTimeFor(DateTime(2026, 1, 1, 5, 59)), StableTime.night);
    });
  });

  group('StableLook', () {
    test('night leaves the lighting exactly as it was', () {
      const night = StableLook.night;
      expect(night.lampLevel, 1);
      expect(night.exposureScale, 1);
      expect(night.environmentIntensity, 1);
    });

    test('day has every artificial light off', () {
      expect(StableLook.day.lampLevel, 0);
      expect(StableLook.day.environmentIntensity, greaterThan(1));
    });
  });

  group('HorseSelectionScreen', () {
    Future<void> pumpAt(WidgetTester tester, DateTime Function() clock) async {
      tester.view.physicalSize = const Size(390 * 3, 844 * 3);
      tester.view.devicePixelRatio = 3;
      addTearDown(tester.view.reset);
      await tester.pumpWidget(
        MaterialApp(
          localizationsDelegates: AppLocalizations.localizationsDelegates,
          supportedLocales: AppLocalizations.supportedLocales,
          onGenerateRoute: fixtureRouter().onGenerateRoute,
          home: HorseSelectionScreen(
            repository: FixtureStableRepository(),
            clock: clock,
            viewerBuilder: (
              context, {
              required controller,
              required onLoad,
              required onProgress,
            }) => _LoadedViewer(controller: controller, onLoad: onLoad),
          ),
        ),
      );
      await tester.pumpAndSettle();
    }

    double skyOpacity(WidgetTester tester) => tester
        .widget<FadeTransition>(
          find.descendant(
            of: find.byType(HorseSelectionScreen),
            matching: find.byWidgetPredicate(
              (w) =>
                  w is FadeTransition &&
                  w.child is DecoratedBox &&
                  ((w.child as DecoratedBox).decoration as BoxDecoration)
                          .gradient
                          ?.colors
                          .first ==
                      StableLook.skyTopDay,
            ),
          ),
        )
        .opacity
        .value;

    testWidgets('shows the sky at noon', (tester) async {
      await pumpAt(tester, () => DateTime(2026, 1, 1, 12));
      expect(skyOpacity(tester), 1);
    });

    testWidgets('hides the sky at 22:00', (tester) async {
      await pumpAt(tester, () => DateTime(2026, 1, 1, 22));
      expect(skyOpacity(tester), 0);
    });

    testWidgets('fades to night when the clock passes 19:00', (tester) async {
      var now = DateTime(2026, 1, 1, 18, 59, 30);
      await pumpAt(tester, () => now);
      expect(skyOpacity(tester), 1);

      now = DateTime(2026, 1, 1, 19, 0, 30);
      await tester.pump(const Duration(minutes: 1));
      await tester.pumpAndSettle();

      expect(skyOpacity(tester), 0);
    });
  });
}
