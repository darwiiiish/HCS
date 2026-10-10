import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:hcs_app/l10n/app_localizations.dart';
import 'package:hcs_app/main.dart';
import 'package:hcs_app/models/app_language.dart';
import 'package:hcs_app/models/member.dart';
import 'package:hcs_app/screens/daily_report_screen.dart';
import 'package:hcs_app/screens/horse_dashboard_screen.dart';
import 'package:hcs_app/screens/horse_reports_screen.dart';
import 'package:hcs_app/screens/horse_selection_screen.dart';
import 'package:hcs_app/screens/login_screen.dart';

import 'fixtures/fake_stable_viewer.dart';
import 'fixtures/fixture_app.dart';
import 'fixtures/fixture_auth_service.dart';
import 'fixtures/fixture_folio.dart';
import 'fixtures/fixture_horses.dart';
import 'fixtures/fixture_stable_repository.dart';

const _all = [AppLanguage.english, AppLanguage.arabic, AppLanguage.hebrew];

Member _member({
  List<AppLanguage> languages = _all,
  AppLanguage language = AppLanguage.english,
}) => Member(
  id: 'member-1',
  email: 'sara@example.com',
  fullName: 'Sara El Masry',
  languages: languages,
  language: language,
);

/// Opens the app on a remembered session for [member], at the stable.
Future<FixtureAuthService> _pumpApp(WidgetTester tester, Member member) async {
  tester.view.physicalSize = const Size(390 * 3, 844 * 3);
  tester.view.devicePixelRatio = 3;
  addTearDown(tester.view.reset);
  final auth = FixtureAuthService(remembered: member);
  await tester.pumpWidget(MyApp(router: fixtureRouter(authService: auth)));
  await tester.pumpAndSettle();
  return auth;
}

Future<void> _openMenu(WidgetTester tester) async {
  await tester.tap(find.byIcon(Icons.menu).first);
  await tester.pumpAndSettle();
}

TextDirection _direction(WidgetTester tester) =>
    Directionality.of(tester.element(find.byType(HorseSelectionScreen)));

void main() {
  group('the language menu', () {
    testWidgets('is not offered to a member allowed only one language', (
      tester,
    ) async {
      await _pumpApp(tester, _member(languages: const [AppLanguage.english]));
      await _openMenu(tester);

      expect(find.text('Profile'), findsOneWidget);
      expect(find.text('Language'), findsNothing);
    });

    testWidgets('lists only the languages the club allows the member', (
      tester,
    ) async {
      await _pumpApp(
        tester,
        _member(languages: const [AppLanguage.english, AppLanguage.hebrew]),
      );
      await _openMenu(tester);
      await tester.tap(find.text('Language'));
      await tester.pumpAndSettle();

      expect(find.text('עברית'), findsOneWidget);
      expect(find.text('العربية'), findsNothing);
    });

    testWidgets('switches the whole app, right to left', (tester) async {
      await _pumpApp(tester, _member());
      expect(_direction(tester), TextDirection.ltr);
      expect(find.text('OPEN DASHBOARD'), findsOneWidget);

      await _openMenu(tester);
      await tester.tap(find.text('Language'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('العربية'));
      await tester.pumpAndSettle();

      expect(_direction(tester), TextDirection.rtl);
      expect(find.text('فتح لوحة المتابعة'), findsOneWidget);
      expect(find.text('OPEN DASHBOARD'), findsNothing);

      // And on to Hebrew, from the menu now in Arabic.
      await _openMenu(tester);
      await tester.tap(find.text('اللغة'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('עברית'));
      await tester.pumpAndSettle();
      expect(find.text('פתיחת לוח המעקב'), findsOneWidget);
      expect(_direction(tester), TextDirection.rtl);
    });

    testWidgets('stays put, and says why, when the club refuses', (
      tester,
    ) async {
      final auth = await _pumpApp(tester, _member());
      auth.refuseLanguage = true;

      await _openMenu(tester);
      await tester.tap(find.text('Language'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('עברית'));
      await tester.pumpAndSettle();

      expect(_direction(tester), TextDirection.ltr);
      expect(find.text('OPEN DASHBOARD'), findsOneWidget);
      expect(
        find.textContaining('Could not switch the language.'),
        findsOneWidget,
      );
    });
  });

  group('the club decides', () {
    testWidgets('the app opens in the language the member last picked', (
      tester,
    ) async {
      await _pumpApp(tester, _member(language: AppLanguage.hebrew));

      expect(_direction(tester), TextDirection.rtl);
      expect(find.text('פתיחת לוח המעקב'), findsOneWidget);
    });

    testWidgets('a language taken away moves the member off it', (
      tester,
    ) async {
      final auth = await _pumpApp(
        tester,
        _member(language: AppLanguage.arabic),
      );
      expect(_direction(tester), TextDirection.rtl);

      auth.clubChanges(_member(languages: const [AppLanguage.english]));
      await tester.pumpAndSettle();

      expect(_direction(tester), TextDirection.ltr);
      expect(find.text('OPEN DASHBOARD'), findsOneWidget);
      await _openMenu(tester);
      expect(find.text('Language'), findsNothing);
    });

    testWidgets('a language given while the app is open appears in the menu', (
      tester,
    ) async {
      final auth = await _pumpApp(
        tester,
        _member(languages: const [AppLanguage.english]),
      );

      auth.clubChanges(
        _member(languages: const [AppLanguage.english, AppLanguage.arabic]),
      );
      await tester.pumpAndSettle();

      await _openMenu(tester);
      expect(find.text('Language'), findsOneWidget);
    });

    testWidgets('the portal stays in the last language after signing out', (
      tester,
    ) async {
      await _pumpApp(tester, _member(language: AppLanguage.arabic));

      await _openMenu(tester);
      await tester.tap(find.text('تسجيل الخروج'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('تسجيل الخروج').last);
      await tester.pumpAndSettle();

      expect(find.byType(LoginPage), findsOneWidget);
      expect(find.text('تسجيل الدخول'), findsOneWidget);
    });
  });

  for (final language in [AppLanguage.arabic, AppLanguage.hebrew]) {
    group('${language.name} lays out on a small phone', () {
      DateTime clock() => DateTime(2026, 9, 27, 16, 42, 7);

      Future<void> pump(WidgetTester tester, Widget home) async {
        tester.view.physicalSize = const Size(360 * 3, 640 * 3);
        tester.view.devicePixelRatio = 3;
        addTearDown(tester.view.reset);
        imageCache.clear();
        await tester.pumpWidget(
          MaterialApp(
            locale: language.locale,
            localizationsDelegates: AppLocalizations.localizationsDelegates,
            supportedLocales: AppLocalizations.supportedLocales,
            onGenerateRoute: fixtureRouter(today: clock).onGenerateRoute,
            home: home,
          ),
        );
        // The dashboard's camera never stops moving, so it cannot settle.
        for (var i = 0; i < 20; i++) {
          await tester.pump(const Duration(milliseconds: 100));
        }
        expect(
          Directionality.of(tester.element(find.byWidget(home))),
          TextDirection.rtl,
        );
      }

      testWidgets('the stable, and every horse on it', (tester) async {
        await pump(
          tester,
          HorseSelectionScreen(
            repository: FixtureStableRepository(),
            viewerBuilder: fakeStableViewer,
          ),
        );
        expect(tester.takeException(), isNull);
      });

      testWidgets('every dashboard', (tester) async {
        for (final horse in kFixtureHorses) {
          await pump(
            tester,
            HorseDashboardScreen(
              horse: horse,
              repository: FixtureStableRepository(),
              clock: clock,
            ),
          );
          expect(tester.takeException(), isNull, reason: horse.name);
        }
      });

      testWidgets('every folio and daily report', (tester) async {
        final folio = fixtureFolio(clock());
        for (final horse in kFixtureHorses) {
          await pump(
            tester,
            HorseReportsScreen(
              horse: horse,
              repository: FixtureStableRepository(today: clock),
              clock: clock,
            ),
          );
          expect(tester.takeException(), isNull, reason: horse.name);
          await pump(
            tester,
            DailyReportScreen(horse: horse, report: folio.first, clock: clock),
          );
          expect(tester.takeException(), isNull, reason: horse.name);
        }
      });

      testWidgets('the portal', (tester) async {
        await pump(tester, LoginPage(authService: FixtureAuthService()));
        expect(tester.takeException(), isNull);
      });
    });
  }
}
