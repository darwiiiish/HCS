import 'dart:io';
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hcs_app/l10n/app_localizations.dart';
import 'package:hcs_app/config/stall_camera.dart';
import 'package:hcs_app/models/horse.dart';
import 'package:hcs_app/models/horse_report.dart';
import 'package:hcs_app/models/member.dart';
import 'package:hcs_app/screens/daily_report/video_row.dart';
import 'package:hcs_app/screens/daily_report_screen.dart';
import 'package:hcs_app/screens/horse_dashboard_screen.dart';
import 'package:hcs_app/screens/horse_reports_screen.dart';
import 'package:hcs_app/theme/app_colors.dart';
import 'package:hcs_app/widgets/camera/recording_viewer.dart';

import 'fixtures/fake_network_images.dart';
import 'fixtures/fixture_app.dart';
import 'fixtures/fixture_folio.dart';
import 'fixtures/fixture_horse_day.dart';
import 'fixtures/fixture_horses.dart';
import 'fixtures/fixture_stable_repository.dart';

/// Marzouk, in bay 5 — the horse in the design.
final Horse _marzouk = kFixtureHorses[4];

/// A Sunday.
DateTime _clock() => DateTime(2026, 9, 27, 16, 42, 7);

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

ThemeData _theme() => ThemeData(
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
);

void _sizeView(WidgetTester tester, {double width = 390, double height = 844}) {
  const dpr = 3.0;
  tester.view.physicalSize = Size(width * dpr, height * dpr);
  tester.view.devicePixelRatio = dpr;
  tester.view.padding = const FakeViewPadding(top: 47 * dpr, bottom: 34 * dpr);
  addTearDown(tester.view.reset);
}

Future<void> _pumpReports(
  WidgetTester tester, {
  Horse? horse,
  Member member = Member.guest,
  double width = 390,
  double height = 844,
}) async {
  _sizeView(tester, width: width, height: height);
  final target = horse ?? _marzouk;
  imageCache.clear();
  await tester.pumpWidget(
    MaterialApp(
      localizationsDelegates: AppLocalizations.localizationsDelegates,
      supportedLocales: AppLocalizations.supportedLocales,
      debugShowCheckedModeBanner: false,
      theme: _theme(),
      onGenerateRoute: fixtureRouter(today: _clock).onGenerateRoute,
      home: HorseReportsScreen(
        horse: target,
        repository: FixtureStableRepository(today: _clock),
        clock: _clock,
        member: member,
      ),
    ),
  );
  await tester.runAsync(() async {
    final context = tester.element(find.byType(HorseReportsScreen));
    await precacheImage(AssetImage(target.liveFrame), context);
    await precacheImage(AssetImage(target.clipFrame), context);
  });
  await tester.pumpAndSettle();
}

Future<void> _pumpDaily(
  WidgetTester tester, {
  Horse? horse,
  DateTime? date,
  double width = 390,
  double height = 844,
}) async {
  _sizeView(tester, width: width, height: height);
  final target = horse ?? _marzouk;
  final folio = fixtureFolio(_clock());
  imageCache.clear();
  await tester.pumpWidget(
    MaterialApp(
      localizationsDelegates: AppLocalizations.localizationsDelegates,
      supportedLocales: AppLocalizations.supportedLocales,
      debugShowCheckedModeBanner: false,
      theme: _theme(),
      onGenerateRoute: fixtureRouter(today: _clock).onGenerateRoute,
      home: DailyReportScreen(
        horse: target,
        report: date == null
            ? folio.first
            : folio.firstWhere((r) => DateUtils.isSameDay(r.date, date)),
        clock: _clock,
      ),
    ),
  );
  await tester.runAsync(() async {
    final context = tester.element(find.byType(DailyReportScreen));
    await precacheImage(AssetImage(target.liveFrame), context);
    await precacheImage(AssetImage(target.clipFrame), context);
  });
  await tester.pumpAndSettle();
}

void main() {
  // Once for the file: registering the families again in a later test hangs
  // the golden capture.
  setUpAll(_loadFonts);
  // Clip thumbnails load as a stall still, as they would from the API.
  setUp(() async => HttpOverrides.global = await FakeNetworkImages.load());
  tearDown(() => HttpOverrides.global = null);

  test('the fixture folio agrees with the design and with the dashboard', () {
    final folio = fixtureFolio(_clock());
    expect(folio, hasLength(60));
    expect(folio.first.date, DateTime(2026, 9, 27));
    expect(folio[1].date, DateTime(2026, 9, 26));
    expect(folio.last.date, DateTime(2026, 7, 30));

    final week = meanWellness(folio.take(7))!;
    final before = meanWellness(folio.skip(7).take(7))!;
    expect((week * 100).toStringAsFixed(1), '95.8');
    expect(((week - before) * 100).toStringAsFixed(1), '1.2');

    final day = kFixtureHorseDay;
    final today = folio.first;
    expect(today.wellness, day.wellness);
    expect(today.drinkingSeconds, day.hydration.seconds);
    expect(today.drinks, day.hydration.events.length);
    expect(today.eatingSeconds, day.nutrition.seconds);
    expect(today.meals, day.nutrition.feeds.length);
    expect(today.activeGoalHours, day.activity.goalHours);
    expect(today.activeHours, closeTo(day.activity.hours, 0.001));
    expect(today.careVisits, day.care.entries.length);
    expect(today.careScheduled, day.care.scheduled);
  });

  testWidgets('shows the horse, the week\'s mean and the past reports', (
    tester,
  ) async {
    await _pumpReports(tester);

    expect(tester.takeException(), isNull);
    expect(find.text('Marzouk'), findsOneWidget);
    expect(find.text('95.8%'), findsOneWidget);
    expect(find.text('7-DAY MEAN'), findsOneWidget);
    expect(find.text('TODAY'), findsOneWidget);
    expect(find.text('Vibrant & Calm'), findsWidgets);
    expect(find.text('Schooling & Settled Appetite'), findsWidgets);
    // Only what matters: no title, back arrow, range pills or summaries.
    expect(find.text('REPORTS'), findsNothing);
    expect(find.byIcon(Icons.arrow_back_ios_new), findsNothing);
    expect(find.text('THIS WEEK'), findsNothing);
    expect(find.text('Arena cadence · Full equilibrium'), findsNothing);
  });

  testWidgets('the past reports run through the whole folio', (tester) async {
    await _pumpReports(tester);

    expect(find.text('SEPTEMBER 2026'), findsOneWidget);
    expect(find.text('AUGUST 2026'), findsOneWidget);
    expect(find.text('JULY 2026'), findsOneWidget);
  });

  testWidgets('a day opens its daily report, with the dashboard\'s figures', (
    tester,
  ) async {
    await _pumpReports(tester);

    await tester.tap(find.text('Vibrant & Calm').first);
    await tester.pumpAndSettle();
    expect(find.byType(DailyReportScreen), findsOneWidget);
    expect(find.text('TODAY, 27 SEP'), findsOneWidget);
    expect(find.text('MARZOUK'), findsOneWidget);
    expect(find.text('STRAIGHT EGYPTIAN ARABIAN'), findsOneWidget);
    expect(find.text('BAY 05'), findsOneWidget);
    expect(find.text('96%'), findsOneWidget);
    expect(
      find.text('"Marzouk was vibrant, calm, and in peak form today."'),
      findsOneWidget,
    );
    // Water and feed as the dashboard has them: time, and how many times.
    expect(find.text('5m 38s', findRichText: true), findsOneWidget);
    expect(find.text('5 drinks'), findsOneWidget);
    expect(find.text('4h 54m', findRichText: true), findsOneWidget);
    expect(find.text('3 times'), findsOneWidget);
    expect(find.textContaining(' L', findRichText: true), findsNothing);
    expect(find.textContaining('kg', findRichText: true), findsNothing);
    expect(find.text('3.7 h', findRichText: true), findsOneWidget);
    // 3h 41m of a 4-hour goal: past half of it.
    expect(find.text('Steady'), findsOneWidget);
    expect(find.text('Visits'), findsOneWidget);
    // The day's videos in place of the highlights, filed in groups.
    expect(find.text('6 VIDEOS'), findsOneWidget);
    for (final group in [
      'Hydration',
      'Nutrition',
      'Out of the stall',
      'Care',
    ]) {
      expect(find.text(group), findsOneWidget);
    }
    expect(find.text('Morning Paddock Turnout'), findsNothing);
    // A group opens on its videos: when, and for how long.
    expect(find.text('08:30'), findsNothing);
    await tester.ensureVisible(find.text('Hydration'));
    await tester.tap(find.text('Hydration'));
    await tester.pumpAndSettle();
    expect(find.text('08:30'), findsOneWidget);
    expect(find.text('1m 20s'), findsOneWidget);
    expect(find.text('14:22'), findsOneWidget);
    // An outing's rows say which way.
    await tester.ensureVisible(find.text('Out of the stall'));
    await tester.tap(find.text('Out of the stall'));
    await tester.pumpAndSettle();
    expect(find.text('Left the stall'), findsOneWidget);
    expect(find.text('08:40 · 3h 41m'), findsOneWidget);
    expect(find.text('Back in the stall'), findsOneWidget);
  });

  testWidgets('a past day shows only that day\'s report', (tester) async {
    await _pumpDaily(tester, date: DateTime(2026, 9, 26));

    expect(find.text('SAT, 26 SEP'), findsOneWidget);
    expect(
      find.text(
        '"Marzouk was full of running and eager on the track yesterday."',
      ),
      findsOneWidget,
    );
    expect(find.text('BAY 05'), findsOneWidget);
    // No strip of other days, and no calendar to switch with.
    expect(find.text('TODAY, 27 SEP'), findsNothing);
    expect(find.text('25 SEP'), findsNothing);
    expect(find.byIcon(Icons.calendar_today), findsNothing);
  });

  testWidgets('the calendar on the list opens the picked day\'s report', (
    tester,
  ) async {
    await _pumpReports(tester);

    await tester.tap(find.byIcon(Icons.calendar_today));
    await tester.pumpAndSettle();
    await tester.tap(
      find.descendant(
        of: find.byType(DatePickerDialog),
        matching: find.text('23'),
      ),
    );
    await tester.tap(find.text('Open'));
    await tester.pumpAndSettle();

    expect(find.byType(DailyReportScreen), findsOneWidget);
    expect(find.text('WED, 23 SEP'), findsOneWidget);
    expect(find.textContaining('out in the sun on Wednesday.'), findsOneWidget);
  });

  testWidgets('a video plays in the app, not in a browser', (tester) async {
    final launched = <MethodCall>[];
    tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
      const MethodChannel('plugins.flutter.io/url_launcher'),
      (call) async {
        launched.add(call);
        return true;
      },
    );
    addTearDown(
      () => tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
        const MethodChannel('plugins.flutter.io/url_launcher'),
        null,
      ),
    );
    await _pumpDaily(tester);

    await tester.ensureVisible(find.text('Care'));
    await tester.tap(find.text('Care'));
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.text('13:30'));
    await tester.tap(find.text('13:30'));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 400));

    final viewer = tester.widget<RecordingViewer>(find.byType(RecordingViewer));
    expect(
      viewer.url.toString(),
      endsWith('/recordings/cam-1330-care.mp4?exp=1&sig=s'),
    );
    expect(viewer.url.isAbsolute, isTrue);
    expect(viewer.title, 'Groom visit · 13:30');
    expect(launched, isEmpty);
  });

  testWidgets('the link to a video can be copied, to watch it anywhere', (
    tester,
  ) async {
    String? copied;
    tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
      SystemChannels.platform,
      (call) async {
        if (call.method == 'Clipboard.setData') {
          copied = (call.arguments as Map)['text'] as String;
        }
        return null;
      },
    );
    addTearDown(
      () => tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
        SystemChannels.platform,
        null,
      ),
    );
    await _pumpDaily(tester);

    await tester.ensureVisible(find.text('Care'));
    await tester.tap(find.text('Care'));
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.text('13:30'));
    final row = find.ancestor(
      of: find.text('13:30'),
      matching: find.byType(VideoRow),
    );
    await tester.tap(
      find.descendant(of: row, matching: find.byIcon(Icons.link)),
    );
    await tester.pump();
    expect(copied, endsWith('/recordings/cam-1330-care.mp4?exp=1&sig=s'));
    expect(Uri.parse(copied!).isAbsolute, isTrue);
    expect(find.text('Link copied'), findsOneWidget);
  });

  testWidgets('every horse\'s daily report fits a narrow phone', (
    tester,
  ) async {
    for (final horse in kFixtureHorses) {
      await _pumpDaily(tester, horse: horse, width: 320, height: 640);
      expect(tester.takeException(), isNull, reason: horse.name);
    }
  });

  testWidgets('the hamburger opens the member menu', (tester) async {
    await _pumpReports(
      tester,
      member: const Member(id: 'm', email: 'sara.el-masry@example.com'),
    );

    await tester.tap(find.byIcon(Icons.menu));
    await tester.pumpAndSettle();
    expect(find.text('Sara El Masry'), findsOneWidget);
    expect(find.text('Log out'), findsOneWidget);
  });

  testWidgets('every horse lays out on a narrow phone without overflowing', (
    tester,
  ) async {
    for (final horse in kFixtureHorses) {
      await _pumpReports(tester, horse: horse, width: 320, height: 640);
      expect(tester.takeException(), isNull, reason: horse.name);
      expect(find.text(horse.name), findsOneWidget);
    }
  });

  testWidgets('the dashboard\'s reports button opens the folio', (
    tester,
  ) async {
    _sizeView(tester);
    imageCache.clear();
    await tester.pumpWidget(
      MaterialApp(
        localizationsDelegates: AppLocalizations.localizationsDelegates,
        supportedLocales: AppLocalizations.supportedLocales,
        theme: _theme(),
        onGenerateRoute: fixtureRouter(today: _clock).onGenerateRoute,
        home: HorseDashboardScreen(
          horse: _marzouk,
          repository: FixtureStableRepository(today: _clock),
          clock: _clock,
        ),
      ),
    );
    // The dashboard's camera keeps animating, so it never settles.
    for (var i = 0; i < 15; i++) {
      await tester.pump(const Duration(milliseconds: 100));
    }

    await tester.tap(find.bySemanticsLabel('Reports tab'));
    for (var i = 0; i < 10; i++) {
      await tester.pump(const Duration(milliseconds: 100));
    }
    expect(find.byType(HorseReportsScreen), findsOneWidget);
    expect(find.text('95.8%'), findsOneWidget);
  });

  group('goldens', () {
    testWidgets('reports', (tester) async {
      await _pumpReports(tester);
      await expectLater(
        find.byType(HorseReportsScreen),
        matchesGoldenFile('goldens/horse_reports.png'),
      );
    });

    testWidgets('daily report', (tester) async {
      // Tall enough to show the whole report without scrolling it.
      await _pumpDaily(tester, height: 1240);
      await expectLater(
        find.byType(DailyReportScreen),
        matchesGoldenFile('goldens/daily_report.png'),
      );
    });

    testWidgets('daily report, groups open', (tester) async {
      await _pumpDaily(tester);
      for (final group in ['Hydration', 'Out of the stall']) {
        await tester.ensureVisible(find.text(group));
        await tester.tap(find.text(group));
        await tester.pumpAndSettle();
      }
      await tester.drag(find.byType(Scrollable).first, const Offset(0, -420));
      await tester.pumpAndSettle();
      await letPicturesLoad(tester);
      await expectLater(
        find.byType(MaterialApp),
        matchesGoldenFile('goldens/daily_report_groups.png'),
      );
    });
  });
}
