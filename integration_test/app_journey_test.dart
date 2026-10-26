// End-to-end journeys through the real app, run on a phone:
//
//   flutter test integration_test -d <phone>      (or .\e2e.ps1)
//
// The app is the real one (the same MyApp, router, screens, animations,
// keyboard, WebView and sounds as on a member's phone). Only HCS's servers
// are replaced, by the fixtures the widget tests use, so the journeys need
// no account, change nothing live and give the same answers every time.
// The phone's own preferences are put back as they were when the run ends.
import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hcs_app/data/stable_update.dart';
import 'package:hcs_app/models/app_language.dart';
import 'package:hcs_app/models/horse_tap_streak.dart';
import 'package:hcs_app/screens/daily_report_screen.dart';
import 'package:hcs_app/screens/horse_dashboard_screen.dart';
import 'package:hcs_app/screens/horse_reports_screen.dart';
import 'package:hcs_app/screens/horse_selection_screen.dart';
import 'package:hcs_app/screens/login_screen.dart';
import 'package:hcs_app/screens/support_chat_screen.dart';
import 'package:hcs_app/services/app_preferences.dart';
import 'package:hcs_app/services/app_tour.dart';
import 'package:hcs_app/widgets/tour_target.dart';
import 'package:hcs_app/services/auth_service.dart';
import 'package:hcs_app/services/horse_alerts.dart';
import 'package:integration_test/integration_test.dart';

import '../test/fixtures/fixture_auth_service.dart';
import '../test/fixtures/fixture_horses.dart';
import '../test/fixtures/fixture_stable_repository.dart';
import 'support/journey.dart';

Finder _text(String text) => find.text(text);

/// The sheet's own fields, not the sign-in behind it.
Finder _sheetFields() => find.descendant(
  of: find.byType(BottomSheet),
  matching: find.byType(TextField),
);

final _next = find.byKey(const ValueKey('tour-next'));
final _locked = find.byKey(const ValueKey('tour-next-locked'));

Finder _target(TourStop stop) =>
    find.byWidgetPredicate((w) => w is TourTarget && w.stop == stop);

AppTour _tourOf(WidgetTester tester) =>
    TourScope.find(tester.element(find.byType(Navigator).first))!;

void main() {
  // On a phone the journeys run under the integration binding; on this
  // machine alone, under the ordinary test one (a fake clock, so quick).
  if (isPhone) {
    IntegrationTestWidgetsFlutterBinding.ensureInitialized();
  } else {
    TestWidgetsFlutterBinding.ensureInitialized();
  }

  setUpAll(keepPhonePreferences);
  tearDownAll(restorePhonePreferences);

  group('1 · getting in', () {
    journeyTest(
      'a new visitor sees the portal, and it tells them what is wrong',
      (tester) async {
        await launch(tester, remembered: false);

        expect(find.byType(LoginPage), findsOneWidget);
        for (final label in [
          'EMAIL',
          'PASSWORD',
          'SIGN IN',
          'REQUEST ACCESS',
        ]) {
          expect(_text(label), findsOneWidget, reason: label);
        }
        expect(_text('Forgot password?'), findsOneWidget);

        // Nothing typed.
        await press(tester, _text('SIGN IN'));
        expect(_text('Enter your email address.'), findsOneWidget);
        expect(_text('Enter your password.'), findsOneWidget);

        // Typing clears the message; a half-typed email is named as such.
        await tester.enterText(find.byType(TextField).first, 'sara');
        await settle(tester, const Duration(milliseconds: 300));
        expect(_text('Enter your email address.'), findsNothing);
        await press(tester, _text('SIGN IN'));
        expect(
          _text('Enter the email address HCS has on file.'),
          findsOneWidget,
        );

        // The eye shows and hides the password.
        await press(tester, find.byIcon(Icons.visibility_outlined));
        expect(find.byIcon(Icons.visibility_off_outlined), findsOneWidget);
      },
    );

    journeyTest(
      'a wrong password is refused kindly and the portal stays usable',
      (tester) async {
        await launch(
          tester,
          remembered: false,
          auth: FixtureAuthService(rejectPassword: 'nope'),
        );

        await tester.enterText(
          find.byType(TextField).first,
          'sara@example.com',
        );
        await tester.enterText(find.byType(TextField).last, 'nope');
        await press(tester, _text('SIGN IN'), then: const Duration(seconds: 2));

        expect(
          _text('That email and password do not match a member.'),
          findsOneWidget,
        );
        expect(find.byType(LoginPage), findsOneWidget);
        expect(_text('SIGN IN'), findsOneWidget);
      },
    );

    journeyTest(
      'signing in lands in the stable, with no way back to the portal',
      (tester) async {
        await launch(tester, remembered: false);

        await tester.enterText(
          find.byType(TextField).first,
          'sara@example.com',
        );
        await tester.enterText(find.byType(TextField).last, 'correct horse');
        await press(tester, _text('SIGN IN'), then: const Duration(seconds: 2));

        expect(find.byType(HorseSelectionScreen), findsOneWidget);
        expect(find.byType(LoginPage), findsNothing);
        expect(
          tester.state<NavigatorState>(find.byType(Navigator).first).canPop(),
          isFalse,
        );
      },
    );

    journeyTest('a remembered session opens straight in the stable', (
      tester,
    ) async {
      await launch(tester);

      expect(find.byType(HorseSelectionScreen), findsOneWidget);
      expect(find.byType(LoginPage), findsNothing);
    });

    journeyTest('with no signal at launch, offers a retry and then gets in', (
      tester,
    ) async {
      final j = await launch(
        tester,
        unreachable: DioException(
          requestOptions: RequestOptions(),
          type: DioExceptionType.connectionError,
        ),
      );
      expect(find.byType(HorseSelectionScreen), findsNothing);
      expect(find.byType(LoginPage), findsNothing);
      expect(
        _text('Cannot reach the stable. Check your connection.'),
        findsOneWidget,
      );

      j.auth.unreachable = null;
      await press(tester, _text('TRY AGAIN'), then: const Duration(seconds: 2));
      expect(find.byType(HorseSelectionScreen), findsOneWidget);
    });

    journeyTest(
      'forgot password: code by email, new password, back to sign in',
      (tester) async {
        final j = await launch(tester, remembered: false);
        await tester.enterText(
          find.byType(TextField).first,
          'sara@example.com',
        );

        await press(tester, _text('Forgot password?'));
        expect(_text('Forgot your password?'), findsOneWidget);

        // Not an email: nothing is sent.
        await tester.enterText(_sheetFields().first, 'not-an-email');
        await press(tester, _text('SEND CODE'));
        expect(_text('Enter a valid email address.'), findsOneWidget);
        expect(j.auth.resetRequests, isEmpty);

        await tester.enterText(_sheetFields().first, 'sara@example.com');
        await press(tester, _text('SEND CODE'));
        expect(j.auth.resetRequests, ['sara@example.com']);
        expect(_text('Check your email'), findsOneWidget);

        // A wrong code can be retyped.
        await tester.enterText(_sheetFields().first, '000000');
        await press(tester, _text('CONTINUE'));
        expect(_text('That code is wrong or has expired.'), findsOneWidget);

        await tester.enterText(_sheetFields().first, j.auth.resetCode);
        await press(tester, _text('CONTINUE'));
        expect(_text('Choose a new password'), findsOneWidget);

        // Too short, then not matching, then right.
        await tester.enterText(_sheetFields().first, 'short');
        await press(tester, _text('CHANGE PASSWORD'));
        expect(_text('Use at least 8 characters.'), findsWidgets);
        await tester.enterText(_sheetFields().first, 'a-new-password');
        await tester.enterText(_sheetFields().last, 'something-else');
        await press(tester, _text('CHANGE PASSWORD'));
        expect(_text('The two passwords do not match.'), findsOneWidget);
        await tester.enterText(_sheetFields().last, 'a-new-password');
        await press(tester, _text('CHANGE PASSWORD'));

        expect(_text('Password changed'), findsOneWidget);
        expect(j.auth.passwordResets.single['password'], 'a-new-password');
        await press(tester, _text('BACK TO SIGN IN'));
        expect(_text('Password changed'), findsNothing);
        expect(find.byType(LoginPage), findsOneWidget);
      },
    );

    journeyTest('request access: a form in the app that reaches HCS', (
      tester,
    ) async {
      final j = await launch(tester, remembered: false);

      await press(tester, _text('REQUEST ACCESS'));
      expect(_text('Become a member'), findsOneWidget);

      // Empty: says what is missing and sends nothing.
      await press(tester, _text('SEND REQUEST'));
      expect(_text('Enter your name.'), findsOneWidget);
      expect(_text('Write a short message.'), findsOneWidget);
      expect(j.auth.requests, isEmpty);

      // HCS cannot take it: what was typed is kept.
      j.auth.refuseRequest = AuthFailure.tooManyAttempts;
      await tester.enterText(
        find.widgetWithText(TextField, 'Your name'),
        'Sara Haddad',
      );
      await tester.enterText(
        find.widgetWithText(TextField, 'Your email'),
        'sara@example.com',
      );
      await tester.enterText(
        find.byWidgetPredicate((w) => w is TextField && w.maxLines == 5),
        '2 horses, cameras with Wi-Fi and RTSP.',
      );
      await press(tester, _text('SEND REQUEST'));
      expect(
        _text(
          'Too many requests from this address. Try again in a few minutes.',
        ),
        findsOneWidget,
      );
      expect(_text('Sara Haddad'), findsOneWidget);

      // Then it goes through.
      j.auth.refuseRequest = null;
      await press(tester, _text('SEND REQUEST'));
      expect(_text('Request sent'), findsOneWidget);
      expect(j.auth.requests.single['email'], 'sara@example.com');
      await press(tester, _text('Close'));
      expect(_text('Request sent'), findsNothing);
    });
  });

  group('2 · the stable', () {
    journeyTest(
      'the real 3D yard loads on this phone and the horses are usable',
      (tester) async {
        if (!isPhone) {
          markTestSkipped('the real 3D yard needs a phone WebView');
          return;
        }
        await launch(tester, realStage: true);

        // The WebView has to start, fetch the model and draw it.
        await waitFor(
          tester,
          _text('Obsidian Crown'),
          timeout: const Duration(seconds: 30),
          reason: 'the first horse',
        );
        var waited = 0;
        while (find.text('LOADING THE STABLE').evaluate().isNotEmpty &&
            waited++ < 600) {
          await tester.pump(const Duration(milliseconds: 100));
        }
        expect(
          find.text('LOADING THE STABLE'),
          findsNothing,
          reason: 'the yard never finished loading',
        );
        expect(_text('TRY AGAIN'), findsNothing, reason: 'the yard failed');

        // Tap the horse on the stage, twice and then a double tap: it answers
        // and the app carries on.
        final stage = tester.getCenter(find.byType(HorseSelectionScreen));
        await tester.tapAt(stage);
        await settle(tester, const Duration(seconds: 2));
        await tester.tapAt(stage);
        await tester.pump(const Duration(milliseconds: 80));
        await tester.tapAt(stage);
        await settle(tester, const Duration(seconds: 3));
        expect(find.byType(HorseSelectionScreen), findsOneWidget);

        // Turn the ring the whole way round, and into the first stall.
        for (final (bay, name) in [
          ('BAY 02', 'Saffron'),
          ('BAY 03', 'Cordoba'),
        ]) {
          await press(tester, find.byIcon(Icons.chevron_right));
          expect(_text(bay), findsOneWidget);
          expect(_text(name), findsOneWidget);
        }
        await press(tester, find.byIcon(Icons.chevron_left));
        await press(tester, find.byIcon(Icons.chevron_left));
        expect(_text('BAY 01'), findsOneWidget);

        await press(
          tester,
          _text('OPEN DASHBOARD'),
          then: const Duration(seconds: 2),
        );
        expect(find.byType(HorseDashboardScreen), findsOneWidget);
        expect(_text('OBSIDIAN CROWN'), findsOneWidget);
      },
    );

    journeyTest('first time: the tips show over the yard until dismissed', (
      tester,
    ) async {
      await launch(tester, tipsSeen: false);

      expect(_text('Drag to look around the stall'), findsOneWidget);
      await press(tester, _text('GOT IT'));
      expect(_text('Drag to look around the stall'), findsNothing);
      expect(await AppPreferences.stableTipsSeen(), isTrue);
    });

    journeyTest(
      'moving between bays: chevrons, swipes, the list and wrapping',
      (tester) async {
        await launch(tester);
        expect(_text('BAY 01'), findsOneWidget);

        await press(tester, find.byIcon(Icons.chevron_left));
        expect(_text('BAY 06'), findsOneWidget);
        expect(_text('Qasim'), findsOneWidget);
        await press(tester, find.byIcon(Icons.chevron_right));
        expect(_text('Obsidian Crown'), findsOneWidget);

        await tester.fling(
          _text('Obsidian Crown'),
          const Offset(-300, 0),
          1200,
        );
        await settle(tester);
        expect(_text('Saffron'), findsOneWidget);
        await tester.fling(_text('Saffron'), const Offset(300, 0), 1200);
        await settle(tester);
        expect(_text('Obsidian Crown'), findsOneWidget);

        await press(tester, find.bySemanticsLabel(RegExp('Show all horses')));
        expect(_text('Your horses (6)'), findsOneWidget);
        await press(tester, _text('Qasim'));
        expect(_text('BAY 06'), findsOneWidget);
      },
    );

    journeyTest(
      'a horse HCS assigns walks in, and one taken away is not left open',
      (tester) async {
        final j = await launch(
          tester,
          stable: FixtureStableRepository(roster: const []),
        );
        expect(_text('No horses yet'), findsOneWidget);
        expect(_text('OPEN DASHBOARD'), findsNothing);

        j.stable
          ..roster = [kFixtureHorses[1]]
          ..push(const HorsesChanged());
        await settle(tester, const Duration(seconds: 2));
        expect(_text('Saffron'), findsOneWidget);

        await press(
          tester,
          _text('OPEN DASHBOARD'),
          then: const Duration(seconds: 2),
        );
        expect(find.byType(HorseDashboardScreen), findsOneWidget);

        // Taken away while the member is looking at it.
        j.stable
          ..roster = const []
          ..push(const HorsesChanged());
        await settle(tester, const Duration(seconds: 2));
        expect(find.byType(HorseDashboardScreen), findsNothing);
        expect(
          _text('This horse is no longer in your stable.'),
          findsOneWidget,
        );
        expect(_text('No horses yet'), findsOneWidget);
      },
    );
  });

  group('3 · a horse, its dashboard and its reports', () {
    journeyTest(
      'dashboard → every vital → reports → a day → back, by the bar and the buttons',
      (tester) async {
        await launch(tester);
        await press(tester, find.byIcon(Icons.chevron_right));
        expect(_text('Saffron'), findsOneWidget);

        await press(
          tester,
          _text('OPEN DASHBOARD'),
          then: const Duration(seconds: 2),
        );
        expect(find.byType(HorseDashboardScreen), findsOneWidget);
        expect(_text('SAFFRON'), findsOneWidget);
        expect(_text('NO CAMERA'), findsOneWidget);
        expect(_text('Behaviour Timeline'), findsOneWidget);

        // Each vital opens its sheet and closes it again.
        for (final (card, title) in [
          ('HYDRATION', 'Hydration'),
          ('NUTRITION', 'Nutrition Intake'),
          ('ACTIVITY', 'Activity & Movement'),
          ('DAILY CARE', 'Daily Care'),
        ]) {
          await press(tester, _text(card).last);
          expect(_text(title), findsOneWidget, reason: card);
          await press(tester, find.byIcon(Icons.close));
          expect(_text(title), findsNothing, reason: card);
        }

        // Reports, from the bar.
        await pressTab(tester, 'Reports');
        expect(find.byType(HorseReportsScreen), findsOneWidget);
        expect(_text('7-DAY MEAN'), findsOneWidget);
        expect(_text('TODAY'), findsOneWidget);
        expect(_text('Vibrant & Calm'), findsWidgets);

        // A day's report: its figures, a group of moments, then the way back.
        await press(
          tester,
          _text('Vibrant & Calm').first,
          then: const Duration(seconds: 2),
        );
        expect(find.byType(DailyReportScreen), findsOneWidget);
        expect(_text('SAFFRON'), findsOneWidget);
        expect(_text('96%'), findsOneWidget);
        expect(_text('5 drinks'), findsOneWidget);
        await press(tester, _text('Hydration'));
        expect(_text('08:30'), findsOneWidget);
        await press(tester, find.byIcon(Icons.arrow_back).first);
        expect(find.byType(DailyReportScreen), findsNothing);
        expect(find.byType(HorseReportsScreen), findsOneWidget);

        // Dashboard and home by the bar.
        await pressTab(tester, 'Dashboard');
        expect(find.byType(HorseDashboardScreen), findsOneWidget);
        await pressTab(tester, 'Home');
        expect(find.byType(HorseDashboardScreen), findsNothing);
        expect(find.byType(HorseReportsScreen), findsNothing);
        expect(_text('Saffron'), findsOneWidget);
        expect(tester.takeException(), isNull);
      },
    );

    journeyTest(
      'earlier days: the calendar opens a report from three weeks ago',
      (tester) async {
        await launch(tester);
        await pressTab(tester, 'Reports');
        expect(find.byType(HorseReportsScreen), findsOneWidget);

        await press(tester, find.byIcon(Icons.calendar_today));
        expect(find.byType(DatePickerDialog), findsOneWidget);
        final earlier = DateTime.now().subtract(const Duration(days: 21));
        await press(
          tester,
          find.descendant(
            of: find.byType(DatePickerDialog),
            matching: find.text('${earlier.day}'),
          ),
        );
        await press(tester, _text('Open'), then: const Duration(seconds: 2));
        expect(find.byType(DailyReportScreen), findsOneWidget);
      },
    );

    journeyTest('the bar holds still while the pages change under it', (
      tester,
    ) async {
      await launch(tester);
      final home = find.byWidgetPredicate(
        (w) =>
            w is Icon &&
            (w.icon == Icons.warehouse_outlined || w.icon == Icons.warehouse),
      );
      final resting = tester.getRect(home);

      for (final tab in [
        'Dashboard',
        'Reports',
        'Dashboard',
        'Home',
        'Reports',
      ]) {
        await tester.tap(find.bySemanticsLabel('$tab tab').last);
        for (var i = 0; i < 16; i++) {
          await tester.pump(const Duration(milliseconds: 50));
          expect(tester.getRect(home), resting, reason: 'on the way to $tab');
        }
      }
    });

    journeyTest('a tapped notification opens the horse it is about', (
      tester,
    ) async {
      final j = await launch(tester);

      j.push.tap(
        const HorseAlert(kind: HorseAlertKind.report, horseId: 'marzouk'),
      );
      await settle(tester, const Duration(seconds: 3));
      expect(find.byType(HorseReportsScreen), findsOneWidget);
      expect(_text('Marzouk'), findsWidgets);
      await pressTab(tester, 'Home');

      j.push.tap(
        const HorseAlert(kind: HorseAlertKind.vital, horseId: 'qasim'),
      );
      await settle(tester, const Duration(seconds: 3));
      expect(find.byType(HorseDashboardScreen), findsOneWidget);
      expect(_text('QASIM'), findsOneWidget);
    });
  });

  group('4 · the menu', () {
    journeyTest(
      'profile, appearance, then log out and come back to the portal',
      (tester) async {
        final j = await launch(tester);

        await openMenu(tester);
        expect(_text('Sara El Masry'), findsOneWidget);
        await press(tester, _text('Profile'));
        expect(_text('sara@example.com'), findsOneWidget);
        expect(_text('SE'), findsWidgets);
        await tester.tapAt(const Offset(10, 10));
        await settle(tester);

        // Light, then dark again.
        await openMenu(tester);
        await press(tester, _text('Appearance'));
        await press(tester, _text('Light'));
        expect(await AppPreferences.themeMode(), ThemeMode.light);
        await openMenu(tester);
        await press(tester, _text('Appearance'));
        await press(tester, _text('Dark'));
        expect(await AppPreferences.themeMode(), ThemeMode.dark);

        // Staying leaves the member where they are.
        await openMenu(tester);
        await press(tester, _text('Log out'));
        expect(_text('Leave the stable?'), findsOneWidget);
        await press(tester, _text('Stay'));
        expect(find.byType(HorseSelectionScreen), findsOneWidget);

        await openMenu(tester);
        await press(tester, _text('Log out'));
        await press(
          tester,
          find.widgetWithText(TextButton, 'Log out'),
          then: const Duration(seconds: 2),
        );
        expect(find.byType(LoginPage), findsOneWidget);
        expect(find.byType(HorseSelectionScreen), findsNothing);
        expect(j.auth.signedOut, isTrue);
      },
    );

    journeyTest('language: Arabic runs right to left and English comes back', (
      tester,
    ) async {
      await launch(tester, member: polyglotMember);

      await openMenu(tester);
      await press(tester, _text('Language'));
      await press(tester, _text('العربية'), then: const Duration(seconds: 2));
      expect(
        Directionality.of(tester.element(find.byType(HorseSelectionScreen))),
        TextDirection.rtl,
      );
      expect(await AppPreferences.language(), AppLanguage.arabic);
      // And the whole journey still lays out in it.
      await press(tester, find.byIcon(Icons.chevron_right));
      await press(tester, find.byIcon(Icons.chevron_left));
      expect(tester.takeException(), isNull);

      await openMenu(tester);
      await press(tester, find.byIcon(Icons.translate));
      await press(tester, _text('English'), then: const Duration(seconds: 2));
      expect(
        Directionality.of(tester.element(find.byType(HorseSelectionScreen))),
        TextDirection.ltr,
      );
      expect(await AppPreferences.language(), AppLanguage.english);
    });

    journeyTest(
      'HCS signing the member out sends them to the portal with a reason',
      (tester) async {
        final j = await launch(tester);
        await pressTab(tester, 'Reports');
        expect(find.byType(HorseReportsScreen), findsOneWidget);

        j.auth.endSession();
        await settle(tester, const Duration(seconds: 2));

        expect(find.byType(LoginPage), findsOneWidget);
        expect(find.byType(HorseReportsScreen), findsNothing);
        expect(_text(j.en.signedOutByHcs), findsOneWidget);
      },
    );
  });

  group('5 · support', () {
    journeyTest(
      'write to HCS from the menu, hear back live, reply, react, and come out',
      (tester) async {
        final j = await launch(tester);

        await openMenu(tester);
        await press(tester, _text('Support'));
        expect(find.byType(SupportChatScreen), findsOneWidget);
        expect(_text('HCS Support'), findsOneWidget);

        // Nothing is sent from an empty box.
        await tester.enterText(find.byType(TextField), '   ');
        await press(tester, find.byTooltip('Send'));
        expect(j.stable.support, isEmpty);

        await tester.enterText(
          find.byType(TextField),
          'When is the farrier coming?',
        );
        await press(tester, find.byTooltip('Send'));
        expect(_text('When is the farrier coming?'), findsOneWidget);
        expect(
          _text(FixtureStableRepository.supportReceivedText),
          findsOneWidget,
        );

        // Support answers while the chat is open.
        j.stable.answer('Thursday morning.');
        await settle(tester, const Duration(seconds: 2));
        expect(_text('Thursday morning.'), findsOneWidget);

        // A reaction.
        await tester.longPress(_text('Thursday morning.'));
        await settle(tester);
        await press(tester, find.bySemanticsLabel('React with ❤️'));
        expect(
          j.stable.support
              .firstWhere((m) => m.fromSupport && m.text == 'Thursday morning.')
              .memberReaction,
          '❤️',
        );

        // Long press → Reply quotes it in the next message.
        await tester.longPress(_text('Thursday morning.'));
        await settle(tester);
        await press(tester, _text('Reply'));
        await tester.enterText(find.byType(TextField), 'What time exactly?');
        await press(tester, find.byTooltip('Send'));
        expect(j.stable.support.last.replyTo?.text, 'Thursday morning.');

        // And out, to the stable they came from.
        await press(tester, find.byType(BackButtonIcon).first);
        expect(find.byType(SupportChatScreen), findsNothing);
        expect(find.byType(HorseSelectionScreen), findsOneWidget);
      },
    );

    journeyTest(
      'an answer while the member is elsewhere notifies, and the notification opens the chat',
      (tester) async {
        final j = await launch(tester);
        await pressTab(tester, 'Reports');

        await j.stable.writeToSupport('Is there room for a second horse?');
        j.stable.answer('Yes, from next month.');
        await settle(tester, const Duration(seconds: 3));
        expect(
          j.alerts.shown,
          isNotEmpty,
          reason: 'no notification was raised',
        );

        j.alerts.tap!();
        await settle(tester, const Duration(seconds: 2));
        expect(find.byType(SupportChatScreen), findsOneWidget);
        expect(_text('Yes, from next month.'), findsOneWidget);
      },
    );

    journeyTest('a message that cannot be sent says so and goes on a retry', (
      tester,
    ) async {
      final j = await launch(tester);
      await openMenu(tester);
      await press(tester, _text('Support'));

      j.stable.failNextWrite = true;
      await tester.enterText(find.byType(TextField), 'Are you there?');
      await press(tester, find.byTooltip('Send'));
      expect(
        find.bySemanticsLabel('Not sent. Tap to try again.'),
        findsOneWidget,
      );

      await press(tester, _text('Are you there?'));
      await press(tester, _text('Try again'));
      expect(j.stable.support.first.text, 'Are you there?');
      expect(find.bySemanticsLabel('Sent'), findsOneWidget);
    });
  });

  group('6 · the Academy', () {
    journeyTest(
      'a new member is walked through every screen and the tour does not return',
      (tester) async {
        await launch(tester, tourSeen: false);
        final tour = _tourOf(tester);
        expect(tour.stop, TourStop.welcome);
        expect(_text('Welcome, Sara El Masry'), findsOneWidget);

        Future<void> nextUntil(TourStop stop) async {
          while (tour.stop != stop) {
            final before = tour.stop!;
            if (_locked.evaluate().isNotEmpty) {
              // The stage holds the way on until the horse has answered a tap
              // and a double tap; the fixture stage cannot be tapped itself.
              tour
                ..horseAnswered(HorseTapReaction.nudge)
                ..horseAnswered(HorseTapReaction.rearUp);
              await settle(tester, const Duration(milliseconds: 400));
            }
            await tester.tap(_next);
            await settle(tester, const Duration(milliseconds: 1500));
            expect(
              tour.stop!.index,
              greaterThan(before.index),
              reason: '$before',
            );
          }
        }

        Future<void> tapLit(TourStop stop) async {
          await tester.tap(_target(stop).last);
          await settle(tester, const Duration(seconds: 3));
        }

        await nextUntil(TourStop.enter);
        await tapLit(TourStop.enter);
        expect(find.byType(HorseDashboardScreen), findsOneWidget);
        await nextUntil(TourStop.reportsTab);

        await tapLit(TourStop.reportsTab);
        expect(find.byType(HorseReportsScreen), findsOneWidget);
        await nextUntil(TourStop.feed);

        await tapLit(TourStop.feed);
        expect(find.byType(DailyReportScreen), findsOneWidget);
        await nextUntil(TourStop.reportBack);

        await tapLit(TourStop.reportBack);
        expect(find.byType(DailyReportScreen), findsNothing);
        await tapLit(TourStop.homeTab);
        expect(find.byType(HorseDashboardScreen), findsNothing);
        expect(tour.stop, TourStop.menu);

        await tapLit(TourStop.menu);
        await nextUntil(TourStop.finish);
        await tester.tap(_next);
        await settle(tester);

        expect(tour.running, isFalse);
        expect(_next, findsNothing);
        expect(await AppPreferences.academySeen('member-1'), isTrue);
        expect(tester.takeException(), isNull);
      },
    );

    journeyTest(
      'a member with several languages chooses one first, and the tour follows',
      (tester) async {
        await launch(tester, member: polyglotMember, tourSeen: false);
        final tour = _tourOf(tester);

        expect(tour.stop, TourStop.language);
        expect(_text('English'), findsOneWidget);
        expect(_text('العربية'), findsOneWidget);
        expect(_text('עברית'), findsOneWidget);

        await press(tester, find.byKey(const ValueKey('tour-language-he')));
        expect(tour.stop, TourStop.welcome);
        expect(
          Directionality.of(tester.element(find.byType(HorseSelectionScreen))),
          TextDirection.rtl,
        );
        expect(await AppPreferences.language(), AppLanguage.hebrew);
      },
    );

    journeyTest('SKIP ends it for good, and the menu can start it again', (
      tester,
    ) async {
      await launch(tester, tourSeen: false);
      final tour = _tourOf(tester);

      await press(tester, find.byKey(const ValueKey('tour-end')));
      expect(tour.running, isFalse);
      expect(await AppPreferences.academySeen('member-1'), isTrue);

      await press(
        tester,
        _target(TourStop.enter).last,
        then: const Duration(seconds: 2),
      );
      expect(find.byType(HorseDashboardScreen), findsOneWidget);
      await openMenu(tester);
      await press(tester, _text('Academy'), then: const Duration(seconds: 2));
      expect(find.byType(HorseDashboardScreen), findsNothing);
      expect(tour.stop, TourStop.welcome);
    });
  });
}
