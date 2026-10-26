import 'dart:io';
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
import 'package:hcs_app/screens/horse_dashboard/behaviour_timeline.dart';
import 'package:hcs_app/screens/horse_dashboard/vital.dart';
import 'package:hcs_app/screens/horse_dashboard/vital_sheets.dart';
import 'package:hcs_app/screens/horse_dashboard/wellness_card.dart';
import 'package:hcs_app/screens/horse_dashboard_screen.dart';
import 'package:hcs_app/screens/login_screen.dart';
import 'package:hcs_app/theme/app_colors.dart';
import 'package:hcs_app/widgets/horse_glyph.dart';

import 'fixtures/fake_network_images.dart';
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

/// A day with nothing in it, as the API sends one.
const Map<String, dynamic> _emptyDayJson = {
  'wellness': 0,
  'hydration': {'target': 30, 'events': []},
  'nutrition': {'consumed': 0, 'ration': 10, 'feeds': []},
  'activity': {'score': 0, 'goalHours': 4, 'sessions': []},
  'care': {'groom': '', 'scheduled': 0, 'entries': []},
  'behaviour': [],
};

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
    // Members start on the Caring Plan.
    expect(find.text('Caring Plan'), findsOneWidget);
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

  testWidgets('the profile says which plan the member is on', (tester) async {
    await _pumpDashboard(
      tester,
      member: const Member(
        id: 'm',
        email: 'sara.el-masry@example.com',
        plan: MembershipPlan.diagnosing,
      ),
    );

    await tester.tap(find.byIcon(Icons.menu));
    await _settle(tester);
    await tester.tap(find.text('Profile'));
    await _settle(tester);

    expect(find.text('MEMBERSHIP'), findsOneWidget);
    expect(find.text('Diagnosing Plan'), findsOneWidget);
    expect(find.text('Caring Plan'), findsNothing);
  });

  // Once for the file: registering the families again in a later test hangs
  // the golden capture.
  setUpAll(_loadFonts);
  // Clip thumbnails load as a stall still, as they would from the API.
  setUp(() async => HttpOverrides.global = await FakeNetworkImages.load());
  tearDown(() => HttpOverrides.global = null);

  testWidgets('shows the horse and every section', (tester) async {
    await _pumpDashboard(tester);

    expect(tester.takeException(), isNull);
    expect(find.text('MARZOUK'), findsOneWidget);
    // The fixture stall has no camera: the still must not pass for live.
    expect(find.text('NO CAMERA'), findsOneWidget);
    expect(find.text('LIVE'), findsNothing);
    // Only the badge and full screen sit on the feed.
    expect(find.text('Resting'), findsNothing);
    expect(find.text('SCORE'), findsOneWidget);
    expect(find.text('Vitality'), findsOneWidget);
    // Water and feed as time, never litres or kilograms.
    expect(find.text('5m 38s'), findsOneWidget);
    expect(find.text('4h 54m'), findsOneWidget);
    expect(find.textContaining(RegExp(r'\d\s?(L|kg)')), findsNothing);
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
    expect(find.textContaining('STALL CAM'), findsNothing);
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
    // Time, against a day's 6 minutes of drinking and 5 hours of eating.
    expect(day.hydration.seconds, 338);
    expect((day.hydration.progress * 100).round(), 94);
    expect(day.nutrition.seconds, 294 * 60);
    expect((day.nutrition.progress * 100).round(), 98);
    // Time out of the stall, all of it the one outing the sheet lists.
    expect(day.activity.hours.toStringAsFixed(1), '3.7');
    expect(day.activity.hoursIn(ActivityPlace.stall), 0);
    expect(
      day.outings.fold(0, (sum, o) => sum + o.seconds),
      day.activity.sessions.fold(0, (sum, s) => sum + s.seconds),
    );
    expect(day.activity.score, closeTo(day.activity.hours / 4, 0.005));
    expect(day.care.progress, 1);
    // The score is the average of the wellness card's four tiles.
    final tiles = [
      day.hydration.progress,
      day.nutrition.progress,
      day.activity.score,
      day.care.progress,
    ];
    expect(day.wellness, closeTo(tiles.reduce((a, b) => a + b) / 4, 0.005));
    final l = lookupAppLocalizations(const Locale('en'));
    expect(minutesLabel(l, 100), '1h 40m');
    expect(minutesLabel(l, 8), '8m');
  });

  for (final (card, title, headline) in [
    ('HYDRATION', 'Hydration', '5m 38s'),
    ('NUTRITION', 'Nutrition Intake', '4h 54m'),
    ('ACTIVITY', 'Activity & Movement', '3.7 Hours'),
    ('DAILY CARE', 'Daily Care', '5 of 5 Done'),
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
      // Water and feed show on the card behind the sheet too.
      expect(find.text(headline), findsWidgets);

      await tester.tap(find.byIcon(Icons.close));
      await _settle(tester);
      expect(find.text(title), findsNothing);
    });
  }

  testWidgets('the score is the average of the four tiles, as they read', (
    tester,
  ) async {
    Future<void> show(Map<Vital, double> progress) => tester.pumpWidget(
      MaterialApp(
        localizationsDelegates: AppLocalizations.localizationsDelegates,
        supportedLocales: AppLocalizations.supportedLocales,
        home: Scaffold(
          body: WellnessCard(
            vitals: {
              for (final MapEntry(key: vital, value: p) in progress.entries)
                vital: VitalReading(
                  progress: p,
                  ring: '${(p * 100).round()}%',
                  value: '',
                ),
            },
          ),
        ),
      ),
    );

    await show({
      Vital.hydration: 0.21,
      Vital.nutrition: 0.012,
      Vital.activity: 0.318,
      Vital.care: 0,
    });
    expect(find.text('21%'), findsOneWidget);
    expect(find.text('1%'), findsOneWidget);
    expect(find.text('32%'), findsOneWidget);
    expect(find.text('0%'), findsOneWidget);
    expect(find.textContaining('13.5'), findsOneWidget);

    await show({
      Vital.hydration: 0.94,
      Vital.nutrition: 0.98,
      Vital.activity: 0.92,
      Vital.care: 1,
    });
    expect(find.textContaining('96'), findsOneWidget);
    expect(find.textContaining('96.'), findsNothing);
  });

  testWidgets('the wellness card tiles are only to read', (tester) async {
    await _pumpDashboard(tester);

    // The earlier of the two ACTIVITY labels is the wellness card's tile.
    await tester.tap(find.text('ACTIVITY').first, warnIfMissed: false);
    await _settle(tester);
    expect(find.text('Activity & Movement'), findsNothing);
  });

  testWidgets('the activity sheet shows each time out of the stall, with '
      'the horse leaving and coming back', (tester) async {
    await _pumpDashboard(tester);
    await tester.tap(find.text('ACTIVITY').last);
    await _settle(tester);

    expect(
      find.text('Any movement the horse makes outside its stall (box).'),
      findsOneWidget,
    );
    expect(find.text('Out of the stall'), findsOneWidget);
    expect(find.text('3h 41m'), findsOneWidget);
    // Only the active time and the outings: no more breakdown by place.
    expect(find.text('PADDOCK'), findsNothing);
    expect(find.text('STALL MOVEMENT'), findsNothing);

    await tester.tap(find.text('COMING BACK'));
    await _settle(tester);
    expect(find.text('Coming back · 12:21'), findsOneWidget);
  });

  testWidgets('the hydration sheet is the time spent drinking, and each '
      'drink on video', (tester) async {
    await _pumpDashboard(tester);
    await tester.tap(find.text('HYDRATION').last);
    await _settle(tester);

    expect(find.text('DRINKING TIME'), findsOneWidget);
    // On the sheet, and on the card behind it.
    expect(find.text('5m 38s'), findsNWidgets(2));
    expect(find.text('5 Drinking Events'), findsOneWidget);
    // Just the clips: no litres, no tags, no notes.
    expect(find.textContaining('L/min'), findsNothing);
    expect(find.text('WATERER'), findsNothing);
    // The drink the camera kept no clip of says so, under its time.
    expect(find.text('58s · No video'), findsOneWidget);

    await tester.tap(find.text('14:22'));
    await _settle(tester);
    expect(find.text('Hydration · 14:22'), findsOneWidget);
  });

  testWidgets('the nutrition sheet is the time spent eating, and each '
      'feed on video', (tester) async {
    await _pumpDashboard(tester);
    await tester.tap(find.text('NUTRITION').last);
    await _settle(tester);

    expect(find.text('EATING TIME'), findsOneWidget);
    expect(find.text('4h 54m'), findsNWidgets(2));
    expect(find.text('3 Eating Events'), findsOneWidget);
    // Just the clips: no kilograms, names or tags.
    expect(find.textContaining('kg'), findsNothing);
    expect(find.text('Midday Hay'), findsNothing);
    expect(find.text('MANGER'), findsNothing);
    expect(find.text('2h 9m · No video'), findsOneWidget);

    await tester.tap(find.text('12:30'));
    await _settle(tester);
    expect(find.text('Nutrition Intake · 12:30'), findsOneWidget);
  });

  testWidgets('the daily care sheet is the visits, each on video from '
      'the groom going in to coming out', (tester) async {
    await _pumpDashboard(tester);
    await tester.tap(find.text('DAILY CARE').last);
    await _settle(tester);

    expect(
      find.text('Each groom visit to the box, recorded from entry to exit.'),
      findsOneWidget,
    );
    expect(find.text('5 of 5 Done'), findsOneWidget);
    // Just the clips: no tasks, notes or entry numbers.
    expect(find.text('Hoof Pick & Coronet Check'), findsNothing);
    expect(find.textContaining('ENTRY'), findsNothing);
    expect(find.text('26m · No video'), findsOneWidget);

    await tester.tap(find.text('13:30'));
    await _settle(tester);
    expect(find.text('Daily Care · 13:30'), findsOneWidget);
  });

  testWidgets('the behaviour timeline shows the latest spells, each its own '
      'kind, with a horse for its postures', (tester) async {
    await _pumpDashboard(tester, height: 1060);

    // The end of the day, on screen: eating, standing, rolling, lying down now.
    expect(find.text('Eating'), findsOneWidget);
    expect(find.text('15:25 · 15m'), findsOneWidget);
    expect(find.text('15:40 · 10m'), findsOneWidget);
    expect(find.text('16:00 · Now'), findsOneWidget);
    // The whole day, midnight's end first: the morning's outing is a swipe back.
    expect(find.text('Out'), findsOneWidget);
    expect(find.text('Drinking'), findsOneWidget);
    expect(
      tester.getCenter(find.text('Out')).dx,
      lessThan(tester.getCenter(find.text('Lying down')).dx),
    );
    // It opens on now.
    final screen = tester.view.physicalSize / tester.view.devicePixelRatio;
    final now = tester.getRect(find.text('16:00 · Now'));
    expect(now.right, lessThanOrEqualTo(screen.width));
    expect(now.left, greaterThan(screen.width / 2));
    expect(find.byType(HorseGlyph), findsNWidgets(4));
    expect(find.byIcon(Icons.directions_walk), findsNothing);
    // Only to read: no videos play from it, though the eating has a clip.
    expect(find.byIcon(Icons.play_arrow_rounded), findsNothing);
    await tester.tap(find.text('Eating'));
    await _settle(tester);
    expect(find.text('Eating · 15:25'), findsNothing);
  });

  testWidgets('back in follows out on the timeline, with only its time', (
    tester,
  ) async {
    await tester.pumpWidget(
      MaterialApp(
        localizationsDelegates: AppLocalizations.localizationsDelegates,
        supportedLocales: AppLocalizations.supportedLocales,
        home: Scaffold(
          body: BehaviourTimeline(
            entries: [
              TimelineEntry(
                kind: BehaviourKind.out,
                at: DateTime(2026, 9, 27, 9),
                seconds: 9000,
              ),
              TimelineEntry(
                kind: BehaviourKind.back,
                at: DateTime(2026, 9, 27, 11, 30),
                seconds: 0,
              ),
              TimelineEntry(
                kind: BehaviourKind.standing,
                at: DateTime(2026, 9, 27, 11, 30),
              ),
            ],
          ),
        ),
      ),
    );
    expect(find.text('Out'), findsOneWidget);
    expect(find.text('09:00 · 2h 30m'), findsOneWidget);
    expect(find.text('In'), findsOneWidget);
    expect(find.text('11:30'), findsOneWidget);
    expect(find.text('11:30 · Now'), findsOneWidget);
  });

  test('an older server, without a timeline, has its postures stand in', () {
    final day = HorseDay.fromJson({
      ..._emptyDayJson,
      'behaviour': [
        {'kind': 'standing', 'at': '2026-09-27T05:34:00.000Z', 'minutes': 40},
        {
          'kind': 'lying_down',
          'at': '2026-09-27T06:14:00.000Z',
          'minutes': null,
        },
      ],
    });
    expect(
      [for (final t in day.timeline) (t.kind, t.seconds)],
      [(BehaviourKind.standing, 2400), (BehaviourKind.lyingDown, null)],
    );
  });

  testWidgets('the horse glyphs', (tester) async {
    await tester.pumpWidget(
      const ColoredBox(
        color: Color(0xFF1E1A16),
        child: Directionality(
          textDirection: TextDirection.ltr,
          child: Center(
            child: RepaintBoundary(
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  HorseGlyph(
                    pose: HorsePose.standing,
                    size: 160,
                    color: Color(0xFFE8DCC8),
                  ),
                  SizedBox(width: 24),
                  HorseGlyph(
                    pose: HorsePose.lyingDown,
                    size: 160,
                    color: Color(0xFFE8DCC8),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
    await expectLater(
      find.byType(RepaintBoundary).first,
      matchesGoldenFile('goldens/horse_glyphs.png'),
    );
  });

  testWidgets('a clip tile shows the clip thumbnail, and one without a '
      'clip shows none', (tester) async {
    await _pumpDashboard(tester);
    await tester.tap(find.text('HYDRATION').last);
    await _settle(tester);

    final pictures = tester
        .widgetList<Image>(find.byType(Image))
        .map((i) => (i.image as NetworkImage).url)
        .toList();
    // Four drinks have clips and thumbnails; the earliest has neither.
    expect(pictures, hasLength(4));
    expect(
      pictures,
      contains(endsWith('/recordings/cam-1422-water.jpg?exp=1&sig=s')),
    );
    expect(Uri.parse(pictures.first).isAbsolute, isTrue);
  });

  testWidgets('the active time card says why the goal is what it is', (
    tester,
  ) async {
    await _pumpDashboard(tester);
    await tester.tap(find.text('ACTIVITY').last);
    await _settle(tester);

    await tester.tap(find.text('3.7 Hours'));
    await _settle(tester);
    expect(find.text('Why 4 hours?'), findsOneWidget);
    expect(find.textContaining('4 hours is a proposed'), findsOneWidget);
    expect(find.text('British Horse Society'), findsOneWidget);
    expect(find.text('RSPCA UK'), findsOneWidget);
    expect(find.text('RSPCA Australia'), findsNWidgets(2));
  });

  for (final (card, goal, title, sources) in [
    (
      'HYDRATION',
      'GOAL 6M',
      'Why 6 minutes?',
      [
        'Giannone et al., 2026 · Veterinary Quarterly',
        'Nyman & Dahlborn, 2001 · Physiology & Behavior',
        'Iowa State University Extension',
      ],
    ),
    (
      'NUTRITION',
      'GOAL 5H',
      'Why 5 hours?',
      [
        'Ragnarsson, Víkingsdóttir & Stefánsdóttir, 2024 · Animals',
        'Auer, Kelemen, Engl & Jenner, 2021 · Animals',
        'NFACC Equine Code Scientists’ Committee, 2012',
      ],
    ),
  ]) {
    testWidgets('the $card sheet says why its goal is what it is, with '
        'the research behind it', (tester) async {
      // Tall enough for every source in the sheet.
      await _pumpDashboard(tester, height: 1200);
      await tester.tap(find.text(card).last);
      await _settle(tester);

      expect(find.text(title), findsNothing);
      await tester.tap(find.text(goal));
      await _settle(tester);
      expect(find.text(title), findsOneWidget);
      for (final source in sources) {
        expect(find.text(source), findsOneWidget);
      }
    });
  }

  test('a day reads its outings, each with the clips it has', () {
    final outing = HorseDay.fromJson({
      ..._emptyDayJson,
      'away': [
        {
          'at': '2026-09-27T09:00:00.000Z',
          'until': '2026-09-27T11:30:00.000Z',
          'minutes': 150,
          'clip': 'a.mp4',
          'returnClip': null,
        },
      ],
    }).outings.single;
    expect(
      (outing.minutes, outing.clip, outing.returnClip),
      (150, 'a.mp4', null),
    );
    // A server from before outings were sent still reads.
    expect(HorseDay.fromJson(_emptyDayJson).outings, isEmpty);
  });

  /// Opens [vital]'s sheet for [day] on its own.
  Future<void> openSheet(WidgetTester tester, Vital vital, HorseDay day) async {
    await tester.pumpWidget(
      MaterialApp(
        localizationsDelegates: AppLocalizations.localizationsDelegates,
        supportedLocales: AppLocalizations.supportedLocales,
        home: Scaffold(
          body: Builder(
            builder: (context) => TextButton(
              onPressed: () =>
                  showVitalSheet(context, vital: vital, day: day),
              child: const Text('open'),
            ),
          ),
        ),
      ),
    );
    await tester.tap(find.text('open'));
    await _settle(tester);
  }

  // 18 minutes out, and still out: the horse left at 09:00.
  final outNow = HorseDay.fromJson({
    ..._emptyDayJson,
    'activity': {
      'score': 0.075,
      'goalHours': 4,
      'sessions': [
        {
          'name': 'Out of the Stall',
          'at': '2026-09-27T09:00:00.000Z',
          'minutes': 18,
          'seconds': 1080,
          'place': 'paddock',
        },
      ],
    },
    'away': [
      {
        'at': '2026-09-27T09:00:00.000Z',
        'until': '2026-09-27T09:18:00.000Z',
        'minutes': 18,
        'seconds': 1080,
        'ongoing': true,
        'clip': null,
        'returnClip': null,
      },
    ],
  });

  testWidgets('under an hour, active time reads in minutes, and an outing '
      'still going on says so', (tester) async {
    final l = lookupAppLocalizations(const Locale('en'));
    final reading = vitalReadings(outNow, l)[Vital.activity]!;
    expect((reading.ring, reading.value), ('18m', '18m'));

    await openSheet(tester, Vital.activity, outNow);
    // The active time and the one outing it is made of.
    expect(find.text('18m'), findsNWidgets(2));
    expect(find.text('0.3 Hours'), findsNothing);
    expect(find.text('Still out'), findsOneWidget);
    expect(find.text('Not yet'), findsOneWidget);
  });

  testWidgets('the nutrition sheet totals its meals to the second, as the '
      'card does', (tester) async {
    final day = HorseDay.fromJson({
      ..._emptyDayJson,
      'nutrition': {
        'targetSeconds': 18000,
        'feeds': [
          for (final (at, seconds) in [('09:00', 40), ('12:00', 85)])
            {
              'name': 'Hay',
              'at': '2026-09-27T$at:00.000Z',
              'minutes': (seconds / 60).round(),
              'seconds': seconds,
            },
        ],
      },
    });
    final l = lookupAppLocalizations(const Locale('en'));
    expect(vitalReadings(day, l)[Vital.nutrition]!.value, '2m 5s');

    await openSheet(tester, Vital.nutrition, day);
    expect(find.text('2m 5s'), findsOneWidget);
  });

  test('a vital with nothing due is done, and times add up to the second', () {
    final day = HorseDay.fromJson({
      ..._emptyDayJson,
      'activity': {'score': 1, 'goalHours': 0, 'sessions': []},
      'care': {
        'groom': '',
        'scheduled': 0,
        'entries': [
          for (final at in ['08:00', '10:00'])
            {
              'task': 'Stall visit',
              'at': '2026-09-27T$at:00.000Z',
              'minutes': 1,
              'seconds': 89,
            },
        ],
      },
    });
    expect(day.care.progress, 1);
    expect(day.activity.goalMet, isTrue);
    // 2 × 89 s is 3 minutes, not the 2 its rounded minutes make.
    expect(day.care.minutes, 3);
    expect(outNow.activity.hours, 0.3);
    expect(outNow.outings.single.ongoing, isTrue);
  });

  testWidgets('the full-screen button opens the live camera', (tester) async {
    await _pumpDashboard(tester);

    await tester.tap(find.byIcon(Icons.fullscreen));
    await _settle(tester);

    // Just the horse's name over the picture, and the time at the foot.
    expect(find.text('Marzouk'), findsOneWidget);
    expect(find.textContaining('Bay 05'), findsNothing);
    expect(find.text('16:42:07'), findsOneWidget);
    expect(find.byType(InteractiveViewer), findsOneWidget);
    // The picture fills the screen, the name on top and the time at the foot.
    final screen = tester.view.physicalSize / tester.view.devicePixelRatio;
    expect(tester.getSize(find.byType(InteractiveViewer)), screen);
    expect(
      tester.getCenter(find.text('Marzouk')).dy,
      lessThan(screen.height / 4),
    );
    expect(
      tester.getCenter(find.text('16:42:07')).dy,
      greaterThan(screen.height * 3 / 4),
    );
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
        await letPicturesLoad(tester);
        await expectLater(
          find.byType(MaterialApp),
          matchesGoldenFile('goldens/horse_dashboard_$file.png'),
        );
      });
    }

    testWidgets('why the activity goal', (tester) async {
      await _pumpDashboard(tester);
      await tester.tap(find.text('ACTIVITY').last);
      await _settle(tester);
      await tester.tap(find.text('3.7 Hours'));
      await _settle(tester);
      await expectLater(
        find.byType(MaterialApp),
        matchesGoldenFile('goldens/horse_dashboard_activity_goal.png'),
      );
    });

    for (final (card, goal, file) in [
      ('HYDRATION', 'GOAL 6M', 'hydration'),
      ('NUTRITION', 'GOAL 5H', 'nutrition'),
    ]) {
      testWidgets('why the $file goal', (tester) async {
        await _pumpDashboard(tester);
        await tester.tap(find.text(card).last);
        await _settle(tester);
        await tester.tap(find.text(goal));
        await _settle(tester);
        await expectLater(
          find.byType(MaterialApp),
          matchesGoldenFile('goldens/horse_dashboard_${file}_goal.png'),
        );
      });
    }
  });
}
