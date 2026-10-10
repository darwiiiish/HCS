import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:hcs_app/main.dart';
import 'package:hcs_app/models/app_language.dart';
import 'package:hcs_app/models/member.dart';
import 'package:hcs_app/screens/daily_report_screen.dart';
import 'package:hcs_app/screens/horse_dashboard_screen.dart';
import 'package:hcs_app/screens/horse_reports_screen.dart';
import 'package:hcs_app/screens/horse_selection_screen.dart';
import 'package:hcs_app/services/app_preferences.dart';
import 'package:hcs_app/services/app_tour.dart';

import 'fixtures/fixture_app.dart';
import 'fixtures/fixture_auth_service.dart';
import 'fixtures/fixture_stable_repository.dart';

const _all = [AppLanguage.english, AppLanguage.arabic, AppLanguage.hebrew];

Member _member({
  List<AppLanguage> languages = const [AppLanguage.english],
  AppLanguage language = AppLanguage.english,
}) => Member(
  id: 'member-1',
  email: 'sara@example.com',
  fullName: 'Sara El Masry',
  languages: languages,
  language: language,
);

const _kFrame = Duration(milliseconds: 50);

/// Lets the app move on by [time]. The tour's ring pulses for as long as it
/// is up, so it never settles for `pumpAndSettle`.
Future<void> _wait(
  WidgetTester tester, [
  Duration time = const Duration(milliseconds: 1500),
]) async {
  for (var waited = Duration.zero; waited < time; waited += _kFrame) {
    await tester.pump(_kFrame);
  }
}

/// Opens the app on a remembered session, at the stable, for a member who
/// has or has not [seen] the tour on this phone.
Future<AppTour> _pumpApp(
  WidgetTester tester, {
  required bool seen,
  Member? member,
  FixtureStableRepository? repository,
  Size size = const Size(390, 844),
}) async {
  final who = member ?? _member();
  SharedPreferences.setMockInitialValues({
    if (seen) 'hcs.academySeen.${who.id}': true,
  });
  tester.view.physicalSize = size * 3;
  tester.view.devicePixelRatio = 3;
  addTearDown(tester.view.reset);
  await tester.pumpWidget(
    MyApp(
      router: fixtureRouter(
        repository: repository,
        authService: FixtureAuthService(remembered: who),
      ),
      initialLanguage: who.language,
    ),
  );
  await _wait(tester);
  return TourScope.find(tester.element(find.byType(Navigator).first))!;
}

Finder _target(TourStop stop) =>
    find.byWidgetPredicate((w) => w is TourTarget && w.stop == stop);

final _next = find.byKey(const ValueKey('tour-next'));

/// Presses NEXT until the tour is at [stop], checking it only ever moves
/// forward.
Future<void> _nextUntil(
  WidgetTester tester,
  AppTour tour,
  TourStop stop,
) async {
  while (tour.stop != stop) {
    final before = tour.stop!;
    await tester.tap(_next);
    await _wait(tester);
    expect(tour.stop!.index, greaterThan(before.index), reason: '$before');
  }
}

/// Taps what the tour has lit for [stop], through the spotlight, as the
/// member would.
Future<void> _tapLit(WidgetTester tester, TourStop stop) async {
  await tester.tap(_target(stop).last);
  await _wait(tester, const Duration(seconds: 3));
}

/// Walks the whole tour through the app from the welcome, as a member doing
/// what each stop asks.
Future<void> _walkTour(WidgetTester tester, AppTour tour) async {
  expect(tour.stop, TourStop.welcome);
  await _nextUntil(tester, tour, TourStop.enter);

  await _tapLit(tester, TourStop.enter);
  expect(find.byType(HorseDashboardScreen), findsOneWidget);
  expect(tour.stop, TourStop.camera);
  await _nextUntil(tester, tour, TourStop.reportsTab);

  await _tapLit(tester, TourStop.reportsTab);
  expect(find.byType(HorseReportsScreen), findsOneWidget);
  expect(tour.stop, TourStop.mean);
  await _nextUntil(tester, tour, TourStop.feed);

  await _tapLit(tester, TourStop.feed);
  expect(find.byType(DailyReportScreen), findsOneWidget);
  expect(tour.stop, TourStop.reportDay);
  await _nextUntil(tester, tour, TourStop.reportBack);

  await _tapLit(tester, TourStop.reportBack);
  expect(find.byType(DailyReportScreen), findsNothing);
  expect(tour.stop, TourStop.homeTab);

  await _tapLit(tester, TourStop.homeTab);
  expect(find.byType(HorseReportsScreen), findsNothing);
  expect(find.byType(HorseDashboardScreen), findsNothing);
  expect(tour.stop, TourStop.menu);

  await _tapLit(tester, TourStop.menu);
  expect(tour.stop, TourStop.drawerProfile);
  await _nextUntil(tester, tour, TourStop.finish);

  await tester.tap(_next);
  await _wait(tester);
  expect(tour.running, isFalse);
}

void main() {
  testWidgets('walks a new member through the app, page by page', (
    tester,
  ) async {
    final tour = await _pumpApp(tester, seen: false);

    expect(find.text('Welcome, Sara El Masry'), findsOneWidget);
    await _walkTour(tester, tour);

    expect(find.byKey(const ValueKey('tour-next')), findsNothing);
    expect(await AppPreferences.academySeen('member-1'), isTrue);
  });

  testWidgets('opens a report and goes through how it is laid out', (
    tester,
  ) async {
    final tour = await _pumpApp(tester, seen: false);
    await _nextUntil(tester, tour, TourStop.enter);
    await _tapLit(tester, TourStop.enter);
    await _nextUntil(tester, tour, TourStop.reportsTab);
    await _tapLit(tester, TourStop.reportsTab);
    await _nextUntil(tester, tour, TourStop.feed);
    await _tapLit(tester, TourStop.feed);

    expect(find.text('A report for every day'), findsOneWidget);
    expect(find.textContaining('12:00 midnight'), findsOneWidget);
    expect(find.textContaining('notification'), findsOneWidget);
    for (final stop in [
      TourStop.reportVitality,
      TourStop.reportPillars,
      TourStop.reportMoments,
      TourStop.reportShare,
      TourStop.reportBack,
    ]) {
      await tester.tap(_next);
      await _wait(tester);
      expect(tour.stop, stop);
    }
  });

  testWidgets('goes through each row of the menu in turn', (tester) async {
    final tour = await _pumpApp(
      tester,
      seen: true,
      member: _member(languages: _all),
    );
    tour.start(memberId: 'member-1', name: 'Sara');
    tour.jumpTo(TourStop.menu);
    await _wait(tester);

    await _tapLit(tester, TourStop.menu);
    final seen = <TourStop>[tour.stop!];
    while (tour.stop != TourStop.finish) {
      await tester.tap(_next);
      await _wait(tester);
      seen.add(tour.stop!);
    }
    expect(seen, [
      TourStop.drawerProfile,
      TourStop.drawerAcademy,
      TourStop.drawerLanguage,
      TourStop.drawerAppearance,
      TourStop.drawerContact,
      // The fixtures have no privacy policy, so that row is not there.
      TourStop.drawerLogOut,
      TourStop.finish,
    ]);
  });

  testWidgets('holds back taps away from what it has lit', (tester) async {
    final tour = await _pumpApp(tester, seen: false);
    await _nextUntil(tester, tour, TourStop.card);

    // The card is lit for reading, not for opening the dashboard under it.
    await tester.tap(_target(TourStop.enter), warnIfMissed: false);
    await _wait(tester);
    expect(find.byType(HorseDashboardScreen), findsNothing);
    expect(tour.stop, TourStop.card);
  });

  testWidgets('SHOW ME does the tapping for the member', (tester) async {
    final tour = await _pumpApp(tester, seen: false);
    await _nextUntil(tester, tour, TourStop.enter);

    expect(find.text('SHOW ME'), findsOneWidget);
    await tester.tap(_next);
    await _wait(tester, const Duration(seconds: 3));

    expect(find.byType(HorseDashboardScreen), findsOneWidget);
    expect(tour.stop, TourStop.camera);
  });

  testWidgets('ends at the cross, and does not come back', (tester) async {
    final tour = await _pumpApp(tester, seen: false);
    await tester.tap(find.byKey(const ValueKey('tour-end')));
    await _wait(tester);

    expect(tour.running, isFalse);
    expect(await AppPreferences.academySeen('member-1'), isTrue);
  });

  testWidgets('does not start for a member who has had it', (tester) async {
    final tour = await _pumpApp(tester, seen: true);

    expect(tour.running, isFalse);
  });

  testWidgets('with no horse, skips the stall and goes on to the menu', (
    tester,
  ) async {
    final tour = await _pumpApp(
      tester,
      seen: false,
      repository: FixtureStableRepository(roster: const []),
    );
    await tester.tap(_next);
    await _wait(tester);
    expect(tour.stop, TourStop.stage);

    await tester.tap(_next);
    await _wait(tester);
    expect(tour.stop, TourStop.sound);

    await tester.tap(_next);
    await _wait(tester);
    expect(tour.stop, TourStop.menu);
  });

  testWidgets('the menu starts it again from the stable, wherever it is', (
    tester,
  ) async {
    final tour = await _pumpApp(tester, seen: true);
    await _tapLit(tester, TourStop.enter);
    expect(find.byType(HorseDashboardScreen), findsOneWidget);

    await tester.tap(find.byIcon(Icons.menu).last);
    await _wait(tester);
    await tester.tap(find.text('Academy'));
    await _wait(tester);

    expect(find.byType(HorseDashboardScreen), findsNothing);
    // Not the first time: straight to the welcome, in the app's language.
    expect(tour.stop, TourStop.welcome);
  });

  group('the first time, with more than one language', () {
    testWidgets('asks which language first, each in its own words', (
      tester,
    ) async {
      final tour = await _pumpApp(
        tester,
        seen: false,
        member: _member(languages: _all),
      );

      expect(tour.stop, TourStop.language);
      expect(find.text('English'), findsOneWidget);
      expect(find.text('العربية'), findsOneWidget);
      expect(find.text('עברית'), findsOneWidget);
      expect(find.text('اختر لغتك'), findsOneWidget);
      expect(find.text('בחר את השפה שלך'), findsOneWidget);
    });

    testWidgets('switches the tour and the whole app to the one picked', (
      tester,
    ) async {
      final tour = await _pumpApp(
        tester,
        seen: false,
        member: _member(languages: _all),
      );
      await tester.tap(find.byKey(const ValueKey('tour-language-ar')));
      await _wait(tester);

      expect(tour.stop, TourStop.welcome);
      expect(find.text('أهلاً، Sara El Masry'), findsOneWidget);
      expect(
        Directionality.of(tester.element(find.byType(HorseSelectionScreen))),
        TextDirection.rtl,
      );
      expect(await AppPreferences.language(), AppLanguage.arabic);
      // And no way back to the choice: it is made.
      expect(find.byKey(const ValueKey('tour-back')), findsNothing);
    });

    testWidgets('NEXT keeps the language the app is in', (tester) async {
      final tour = await _pumpApp(
        tester,
        seen: false,
        member: _member(languages: _all),
      );
      await tester.tap(_next);
      await _wait(tester);

      expect(tour.stop, TourStop.welcome);
      expect(find.text('Welcome, Sara El Masry'), findsOneWidget);
    });

    testWidgets('a single language skips straight to the welcome', (
      tester,
    ) async {
      final tour = await _pumpApp(tester, seen: false);

      expect(tour.stop, TourStop.welcome);
    });
  });

  for (final language in AppLanguage.values) {
    testWidgets('every stop fits a small phone in ${language.nativeName}', (
      tester,
    ) async {
      final tour = await _pumpApp(
        tester,
        seen: false,
        member: _member(languages: _all, language: language),
        size: const Size(360, 640),
      );
      expect(tour.stop, TourStop.language);
      await tester.tap(find.byKey(ValueKey('tour-language-${language.code}')));
      await _wait(tester);
      await _walkTour(tester, tour);
      expect(tester.takeException(), isNull);
    });
  }
}
