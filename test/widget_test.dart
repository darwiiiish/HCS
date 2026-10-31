import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:hcs_app/main.dart';
import 'package:hcs_app/models/member.dart';
import 'package:hcs_app/services/auth_service.dart';
import 'package:hcs_app/screens/horse_selection_screen.dart';
import 'package:hcs_app/screens/login_screen.dart';

import 'fixtures/fixture_app.dart';
import 'fixtures/fixture_auth_service.dart';

Future<void> pumpLogin(WidgetTester tester, {FixtureAuthService? auth}) async {
  // The login screen is a tall phone layout; the default 800x600 test surface
  // leaves the CTA off-screen and out of reach of tap(). Taller than a real
  // phone, as the test font's square glyphs wrap the 360-wide layout this
  // is drawn from (see ScreenScale) onto more lines than the app's own do.
  tester.view.physicalSize = const Size(390 * 3, 1050 * 3);
  tester.view.devicePixelRatio = 3;
  addTearDown(tester.view.reset);

  await tester.pumpWidget(MyApp(router: fixtureRouter(authService: auth)));
  // Let the login screen's entrance animation run out.
  await tester.pumpAndSettle();
}

Future<void> signIn(WidgetTester tester, {String password = 'hunter2'}) async {
  await tester.enterText(find.byType(TextField).first, 'me@example.com');
  await tester.enterText(find.byType(TextField).last, password);
  await tester.tap(find.text('SIGN IN'));
  await tester.pump();
}

void main() {
  testWidgets('the app opens straight on the login page', (
    WidgetTester tester,
  ) async {
    await pumpLogin(tester);

    expect(find.byType(LoginPage), findsOneWidget);
  });

  testWidgets('Login page shows the portal fields', (
    WidgetTester tester,
  ) async {
    await pumpLogin(tester);

    expect(find.text('EMAIL'), findsOneWidget);
    expect(find.text('PASSWORD'), findsOneWidget);
    expect(find.text('Forgot password?'), findsOneWidget);
    expect(find.text('SIGN IN'), findsOneWidget);
    expect(find.text('REQUEST ACCESS'), findsOneWidget);
  });

  testWidgets('empty fields say what is missing under each one', (
    WidgetTester tester,
  ) async {
    await pumpLogin(tester);

    await tester.tap(find.text('SIGN IN'));
    await tester.pump();

    expect(find.text('Enter your email address.'), findsOneWidget);
    expect(find.text('Enter your password.'), findsOneWidget);

    // Typing into a field clears its message.
    await tester.enterText(find.byType(TextField).first, 'me');
    await tester.pump();
    expect(find.text('Enter your email address.'), findsNothing);

    await tester.tap(find.text('SIGN IN'));
    await tester.pump();
    expect(
      find.text('Enter the email address HCS has on file.'),
      findsOneWidget,
    );
  });

  testWidgets('signing in opens the stable, with no way back to the portal', (
    WidgetTester tester,
  ) async {
    await pumpLogin(tester);

    await signIn(tester);
    expect(find.text('SIGNING IN…'), findsOneWidget);

    await tester.pump(const Duration(seconds: 1));
    await tester.pumpAndSettle();
    expect(find.byType(HorseSelectionScreen), findsOneWidget);
    expect(find.byType(LoginPage), findsNothing);

    // Back from the stable leaves the app rather than returning to a
    // portal the member is already signed in past.
    final navigator = tester.state<NavigatorState>(find.byType(Navigator));
    expect(navigator.canPop(), isFalse);
  });

  testWidgets('a refused sign-in says why and leaves the portal usable', (
    WidgetTester tester,
  ) async {
    await pumpLogin(tester, auth: FixtureAuthService(rejectPassword: 'nope'));

    await signIn(tester, password: 'nope');
    await tester.pump(const Duration(seconds: 1));
    await tester.pump();

    expect(
      find.text('That email and password do not match a member.'),
      findsOneWidget,
    );
    expect(find.text('SIGN IN'), findsOneWidget);
  });

  testWidgets('Password visibility toggle flips the obscure state', (
    WidgetTester tester,
  ) async {
    await pumpLogin(tester);

    expect(find.byIcon(Icons.visibility_outlined), findsOneWidget);

    await tester.tap(find.byIcon(Icons.visibility_outlined));
    await tester.pumpAndSettle();

    expect(find.byIcon(Icons.visibility_off_outlined), findsOneWidget);
  });

  group('Forgot password', () {
    /// The fields in the sheet, not the sign-in behind it.
    Finder sheetFields() => find.descendant(
      of: find.byType(BottomSheet),
      matching: find.byType(TextField),
    );

    Future<void> openSheet(WidgetTester tester) async {
      await tester.tap(find.text('Forgot password?'));
      await tester.pumpAndSettle();
    }

    Future<void> askForCode(WidgetTester tester) async {
      await tester.enterText(sheetFields().first, 'me@example.com');
      await tester.tap(find.text('SEND CODE'));
      await tester.pumpAndSettle();
    }

    testWidgets('asks for the email, starting from the one typed', (
      tester,
    ) async {
      await pumpLogin(tester);
      await tester.enterText(find.byType(TextField).first, 'me@example.com');

      await openSheet(tester);

      expect(find.text('Forgot your password?'), findsOneWidget);
      expect(find.text('SEND CODE'), findsOneWidget);
      expect(
        tester.widget<TextField>(sheetFields().first).controller!.text,
        'me@example.com',
      );
    });

    testWidgets('sends no code to something that is not an email', (
      tester,
    ) async {
      final auth = FixtureAuthService();
      await pumpLogin(tester, auth: auth);
      await openSheet(tester);

      await tester.enterText(sheetFields().first, 'not-an-email');
      await tester.tap(find.text('SEND CODE'));
      await tester.pumpAndSettle();

      expect(find.text('Enter a valid email address.'), findsOneWidget);
      expect(auth.resetRequests, isEmpty);
    });

    testWidgets('emails a code, then takes a new password typed twice', (
      tester,
    ) async {
      final auth = FixtureAuthService();
      await pumpLogin(tester, auth: auth);
      await openSheet(tester);

      await askForCode(tester);
      expect(auth.resetRequests, ['me@example.com']);
      expect(find.text('Check your email'), findsOneWidget);
      expect(find.textContaining('me@example.com'), findsWidgets);

      await tester.enterText(sheetFields().first, auth.resetCode);
      await tester.tap(find.text('CONTINUE'));
      await tester.pumpAndSettle();
      expect(find.text('Choose a new password'), findsOneWidget);

      await tester.enterText(sheetFields().first, 'a-new-password');
      await tester.enterText(sheetFields().last, 'a-new-password');
      await tester.tap(find.text('CHANGE PASSWORD'));
      await tester.pumpAndSettle();

      expect(auth.passwordResets, [
        {
          'email': 'me@example.com',
          'code': auth.resetCode,
          'password': 'a-new-password',
        },
      ]);
      expect(find.text('Password changed'), findsOneWidget);

      // Back on the sign-in, ready for the new password.
      await tester.tap(find.text('BACK TO SIGN IN'));
      await tester.pumpAndSettle();
      expect(find.text('Password changed'), findsNothing);
      expect(
        tester.widget<TextField>(find.byType(TextField).first).controller!.text,
        'me@example.com',
      );
    });

    testWidgets('says when the code is wrong and lets it be retyped', (
      tester,
    ) async {
      final auth = FixtureAuthService();
      await pumpLogin(tester, auth: auth);
      await openSheet(tester);
      await askForCode(tester);

      await tester.enterText(sheetFields().first, '000000');
      await tester.tap(find.text('CONTINUE'));
      await tester.pumpAndSettle();

      expect(find.text('That code is wrong or has expired.'), findsOneWidget);
      expect(find.text('Choose a new password'), findsNothing);

      await tester.enterText(sheetFields().first, auth.resetCode);
      await tester.tap(find.text('CONTINUE'));
      await tester.pumpAndSettle();
      expect(find.text('Choose a new password'), findsOneWidget);
    });

    testWidgets('only takes digits, six of them', (tester) async {
      final auth = FixtureAuthService();
      await pumpLogin(tester, auth: auth);
      await openSheet(tester);
      await askForCode(tester);

      await tester.enterText(sheetFields().first, '12ab34567890');
      expect(
        tester.widget<TextField>(sheetFields().first).controller!.text,
        '123456',
      );

      await tester.enterText(sheetFields().first, '123');
      await tester.tap(find.text('CONTINUE'));
      await tester.pumpAndSettle();
      expect(
        find.text('Enter the 6-digit code from the email.'),
        findsOneWidget,
      );
    });

    testWidgets('wants a password that is long enough and typed twice', (
      tester,
    ) async {
      final auth = FixtureAuthService();
      await pumpLogin(tester, auth: auth);
      await openSheet(tester);
      await askForCode(tester);
      await tester.enterText(sheetFields().first, auth.resetCode);
      await tester.tap(find.text('CONTINUE'));
      await tester.pumpAndSettle();

      await tester.enterText(sheetFields().first, 'short');
      await tester.tap(find.text('CHANGE PASSWORD'));
      await tester.pumpAndSettle();
      expect(find.text('Use at least 8 characters.'), findsWidgets);

      await tester.enterText(sheetFields().first, 'long-enough');
      await tester.enterText(sheetFields().last, 'something-else');
      await tester.tap(find.text('CHANGE PASSWORD'));
      await tester.pumpAndSettle();
      expect(find.text('The two passwords do not match.'), findsOneWidget);
      expect(auth.passwordResets, isEmpty);
    });

    testWidgets('sends a new code on request', (tester) async {
      final auth = FixtureAuthService();
      await pumpLogin(tester, auth: auth);
      await openSheet(tester);
      await askForCode(tester);

      await tester.tap(find.text('Send a new code'));
      await tester.pumpAndSettle();

      expect(auth.resetRequests, ['me@example.com', 'me@example.com']);
      expect(find.text('A new code is on its way.'), findsOneWidget);
    });

    testWidgets('says so when HCS cannot be reached', (tester) async {
      final auth = FixtureAuthService()
        ..refuseReset = AuthFailure.unreachable;
      await pumpLogin(tester, auth: auth);
      await openSheet(tester);

      await tester.enterText(sheetFields().first, 'me@example.com');
      await tester.tap(find.text('SEND CODE'));
      await tester.pumpAndSettle();

      expect(
        find.text('Cannot reach the stable. Check your connection.'),
        findsOneWidget,
      );
      expect(find.text('SEND CODE'), findsOneWidget);
    });
  });

  group('Request Access', () {
    Future<void> fill(WidgetTester tester) async {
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
    }

    testWidgets('opens a form in the app, not the mail app', (tester) async {
      await pumpLogin(tester);

      await tester.tap(find.text('REQUEST ACCESS'));
      await tester.pumpAndSettle();

      expect(find.text('Become a member'), findsOneWidget);
      expect(find.text('SEND REQUEST'), findsOneWidget);
      // No phone number is asked for; the message's hint lists what HCS
      // needs to know.
      expect(find.byIcon(Icons.call_outlined), findsNothing);
      expect(find.textContaining('How many horses?'), findsOneWidget);
      expect(find.textContaining('support RTSP?'), findsOneWidget);
    });

    testWidgets('says what is missing and sends nothing', (tester) async {
      final auth = FixtureAuthService();
      await pumpLogin(tester, auth: auth);
      await tester.tap(find.text('REQUEST ACCESS'));
      await tester.pumpAndSettle();

      await tester.enterText(
        find.widgetWithText(TextField, 'Your email'),
        'not-an-email',
      );
      await tester.tap(find.text('SEND REQUEST'));
      await tester.pump();

      expect(find.text('Enter your name.'), findsOneWidget);
      expect(find.text('Enter a valid email address.'), findsOneWidget);
      expect(find.text('Write a short message.'), findsOneWidget);
      expect(auth.requests, isEmpty);
    });

    testWidgets('sends the request to HCS and thanks the visitor', (
      tester,
    ) async {
      final auth = FixtureAuthService();
      await pumpLogin(tester, auth: auth);
      await tester.tap(find.text('REQUEST ACCESS'));
      await tester.pumpAndSettle();

      await fill(tester);
      await tester.tap(find.text('SEND REQUEST'));
      await tester.pumpAndSettle();

      expect(auth.requests, [
        {
          'name': 'Sara Haddad',
          'email': 'sara@example.com',
          'message': '2 horses, cameras with Wi-Fi and RTSP.',
          'subject': 'Membership enquiry',
          'language': 'en',
        },
      ]);
      expect(find.text('Request sent'), findsOneWidget);

      await tester.tap(find.text('Close'));
      await tester.pumpAndSettle();
      expect(find.text('Request sent'), findsNothing);
    });

    testWidgets('keeps what was typed when HCS cannot take it', (tester) async {
      final auth = FixtureAuthService()
        ..refuseRequest = AuthFailure.tooManyAttempts;
      await pumpLogin(tester, auth: auth);
      await tester.tap(find.text('REQUEST ACCESS'));
      await tester.pumpAndSettle();

      await fill(tester);
      await tester.tap(find.text('SEND REQUEST'));
      await tester.pumpAndSettle();

      expect(
        find.text(
          'Too many requests from this address. Try again in a few minutes.',
        ),
        findsOneWidget,
      );
      expect(find.text('Sara Haddad'), findsOneWidget);
      expect(find.text('SEND REQUEST'), findsOneWidget);

      auth.refuseRequest = null;
      await tester.tap(find.text('SEND REQUEST'));
      await tester.pumpAndSettle();
      expect(find.text('Request sent'), findsOneWidget);
    });
  });

  group('opening the app on a remembered session', () {
    testWidgets('goes straight to the stable', (tester) async {
      await pumpLogin(
        tester,
        auth: FixtureAuthService(
          remembered: const Member(id: 'member-1', email: 'me@example.com'),
        ),
      );

      expect(find.byType(HorseSelectionScreen), findsOneWidget);
      expect(find.byType(LoginPage), findsNothing);
    });

    testWidgets('offline, offers a retry instead of the portal', (
      tester,
    ) async {
      final auth = FixtureAuthService(
        remembered: const Member(id: 'member-1', email: 'me@example.com'),
        unreachable: DioException(
          requestOptions: RequestOptions(),
          type: DioExceptionType.connectionError,
        ),
      );
      await pumpLogin(tester, auth: auth);

      expect(find.byType(LoginPage), findsNothing);
      expect(
        find.text('Cannot reach the stable. Check your connection.'),
        findsOneWidget,
      );

      auth.unreachable = null;
      await tester.tap(find.text('TRY AGAIN'));
      await tester.pumpAndSettle();
      expect(find.byType(HorseSelectionScreen), findsOneWidget);
    });
  });
}
