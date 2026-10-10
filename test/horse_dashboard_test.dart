import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hcs_app/config/stall_camera.dart';
import 'package:hcs_app/l10n/labels.dart';
import 'package:hcs_app/models/camera_stream.dart';
import 'package:hcs_app/models/horse.dart';
import 'package:hcs_app/models/horse_day.dart';
import 'package:hcs_app/models/member.dart';
import 'package:hcs_app/screens/horse_dashboard_screen.dart';
import 'package:hcs_app/screens/login_screen.dart';
import 'package:hcs_app/theme/app_colors.dart';

import 'fixtures/fixture_app.dart';
import 'fixtures/fixture_horse_day.dart';
import 'fixtures/fixture_horses.dart';
import 'fixtures/fixture_stable_repository.dart';

/// Marzouk, in bay 5 — the horse in the design.
final Horse _marzouk = kFixtureHorses[4];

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

/// The live feed drifts, its dot pulses and its clock ticks for as long as
/// the screen is open, so nothing here can wait for the screen to settle:
/// it pumps past the entrance and the rings filling instead.
Future<void> _pumpDashboard(
  WidgetTester tester, {
  Horse? horse,
  Member member = Member.guest,
  FixtureStableRepository? repository,
  double width = 390,
  double height = 844,
}) async {
  const dpr = 3.0;
  tester.view.physicalSize = Size(width * dpr, height * dpr);
  tester.view.devicePixelRatio = dpr;
  tester.view.padding = const FakeViewPadding(top: 47 * dpr, bottom: 34 * dpr);
  addTearDown(tester.view.reset);

  final target = horse ?? _marzouk;
  // A decode left over from an earlier test never completes in this one.
  imageCache.clear();
  await tester.pumpWidget(
    MaterialApp(
      localizationsDelegates: AppLocalizations.localizationsDelegates,
      supportedLocales: AppLocalizations.supportedLocales,
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        brightness: Brightness.dark,
        fontFamily: 'Manrope',
        scaffoldBackgroundColor: AppColors.surface,
        colorScheme: ColorScheme.fromSeed(
          seedColor: AppColors.primary,
          brightness: Brightness.dark,
          surface: AppColors.surface,
          primary: AppColors.primary,
          onPrimary: AppColors.onPrimary,
        ),
      ),
      onGenerateRoute: fixtureRouter().onGenerateRoute,
      home: HorseDashboardScreen(
        horse: target,
        repository: repository ?? FixtureStableRepository(),
        clock: () => DateTime(2026, 9, 27, 16, 42, 7),
        member: member,
      ),
    ),
  );
  await tester.runAsync(() async {
    final context = tester.element(find.byType(HorseDashboardScreen));
    await precacheImage(AssetImage(target.liveFrame), context);
    await precacheImage(AssetImage(target.clipFrame), context);
  });
  await _settle(tester);
}

Future<void> _settle(WidgetTester tester) async {
  for (var i = 0; i < 15; i++) {
    await tester.pump(const Duration(milliseconds: 100));
  }
}

void main() {
  testWidgets('the hamburger opens the member profile and logs out', (
    tester,
  ) async {
    await _pumpDashboard(
      tester,
      member: const Member(id: 'm', email: 'sara.el-masry@example.com'),
    );

    await tester.tap(find.byIcon(Icons.menu));
    await _settle(tester);
    expect(find.text('Sara El Masry'), findsOneWidget);

    await tester.tap(find.text('Profile'));
    await _settle(tester);
    expect(find.text('sara.el-masry@example.com'), findsOneWidget);
    expect(find.text('SE'), findsOneWidget);
    Navigator.of(tester.element(find.text('SE'))).pop();
    await _settle(tester);

    await tester.tap(find.byIcon(Icons.menu));
    await _settle(tester);
    await tester.tap(find.text('Log out'));
    await _settle(tester);
    expect(find.text('Leave the stable?'), findsOneWidget);
    await tester.tap(find.widgetWithText(TextButton, 'Log out'));
    await _settle(tester);
    expect(find.byType(LoginPage), findsOneWidget);
    expect(find.byType(HorseDashboardScreen), findsNothing);
  });

  // Once for the file: registering the families again in a later test hangs
  // the golden capture.
  setUpAll(_loadFonts);

  testWidgets('shows the horse and every section', (tester) async {
    await _pumpDashboard(tester);

    expect(tester.takeException(), isNull);
    expect(find.text('MARZOUK'), findsOneWidget);
    // The fixture stall has no camera: the still must not pass for live.
    expect(find.text('NO CAMERA'), findsOneWidget);
    expect(find.text('LIVE'), findsNothing);
    expect(find.text('Resting'), findsOneWidget);
    expect(find.text('SCORE'), findsOneWidget);
    expect(find.text('Vitality'), findsOneWidget);
    expect(find.text('36L'), findsOneWidget);
    expect(find.text('5/5 Done'), findsOneWidget);
    expect(find.text('Behaviour Timeline'), findsOneWidget);
    expect(find.text('16:00 · Now'), findsOneWidget);
  });

  testWidgets('a stall camera that will not play says so, and is asked for '
      'again', (tester) async {
    final stable = FixtureStableRepository()
      ..cameras = [
        CameraStream(
          cameraId: 'cam-1',
          name: 'Stall cam',
          url: Uri.parse('http://relay.test/cam-1/index.m3u8'),
          token: 'ticket',
          expiresAt: DateTime(2026, 9, 27, 20),
        ),
      ];
    await _pumpDashboard(tester, repository: stable);
    await _settle(tester);

    // No video engine under flutter_test, so the feed drops at once.
    expect(find.text('OFFLINE'), findsOneWidget);
    expect(find.text('STALL CAM · 16:42:07'), findsOneWidget);
    final reads = stable.cameraReads;

    await tester.pump(const Duration(seconds: 11));
    expect(stable.cameraReads, reads + 1);
  });

  testWidgets('every horse in the ring lays out without overflowing', (
    tester,
  ) async {
    for (final horse in kFixtureHorses) {
      // A small phone, where the names and tiles are tightest.
      await _pumpDashboard(tester, horse: horse, width: 360, height: 640);
      expect(tester.takeException(), isNull, reason: horse.name);
    }
  });

  testWidgets('the fixture day adds up to the figures the design shows', (
    tester,
  ) async {
    final day = kFixtureHorseDay;
    expect(day.hydration.litres, closeTo(36, 0.01));
    expect((day.hydration.progress * 100).round(), 94);
    expect(day.activity.hours.toStringAsFixed(1), '4.2');
    expect(day.activity.hoursIn(ActivityPlace.paddock), 2.5);
    expect(day.activity.hoursIn(ActivityPlace.stall).toStringAsFixed(1), '1.7');
    expect(day.care.progress, 1);
    final l = lookupAppLocalizations(const Locale('en'));
    expect(minutesLabel(l, 100), '1h 40m');
    expect(minutesLabel(l, 8), '8m');
  });

  for (final (card, title, headline) in [
    ('HYDRATION', 'Hydration Telemetry', '36 Litres'),
    ('NUTRITION', 'Nutrition Intake & Feeding', '98% Consumed'),
    ('ACTIVITY', 'Daily Movement & Activity', '4.2 Hours'),
    ('DAILY CARE', 'Daily Care & Groom Log', '5 of 5 Done'),
  ]) {
    testWidgets('the $card card opens its sheet, and it closes', (
      tester,
    ) async {
      await _pumpDashboard(tester);

      // The wellness card's tiles carry the same labels; the vitality card
      // is the later of the two.
      await tester.tap(find.text(card).last);
      await _settle(tester);
      expect(find.text(title), findsOneWidget);
      expect(find.text(headline), findsOneWidget);

      await tester.tap(find.byIcon(Icons.close));
      await _settle(tester);
      expect(find.text(title), findsNothing);
    });
  }

  testWidgets('the full-screen button opens the live camera', (tester) async {
    await _pumpDashboard(tester);

    await tester.tap(find.byIcon(Icons.fullscreen));
    await _settle(tester);

    expect(find.text('Marzouk · Bay 05'), findsOneWidget);
    expect(find.byType(InteractiveViewer), findsOneWidget);
  });

  group('goldens', () {
    testWidgets('dashboard', (tester) async {
      // Tall enough to show the whole page without scrolling it.
      await _pumpDashboard(tester, height: 1060);
      // The day arrives a frame after the screen opens; give the camera's
      // drift that frame back so it is caught where the design has it.
      await tester.pump(const Duration(milliseconds: 100));
      await expectLater(
        find.byType(HorseDashboardScreen),
        matchesGoldenFile('goldens/horse_dashboard.png'),
      );
    });

    for (final (card, file) in [
      ('HYDRATION', 'hydration'),
      ('NUTRITION', 'nutrition'),
      ('ACTIVITY', 'activity'),
      ('DAILY CARE', 'care'),
    ]) {
      testWidgets('$file sheet', (tester) async {
        await _pumpDashboard(tester);
        await tester.tap(find.text(card).last);
        await _settle(tester);
        await expectLater(
          find.byType(MaterialApp),
          matchesGoldenFile('goldens/horse_dashboard_$file.png'),
        );
      });
    }
  });
}
