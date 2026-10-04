import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:hcs_app/main.dart';
import 'package:hcs_app/screens/login_screen.dart';

import 'fixtures/fixture_app.dart';
import 'fixtures/fixture_auth_service.dart';

Future<void> pumpLogin(
  WidgetTester tester, {
  FixtureAuthService? auth,
}) async {
  // The login screen is a tall phone layout; the default 800x600 test surface
  // leaves the CTA off-screen and out of reach of tap().
  tester.view.physicalSize = const Size(390 * 3, 900 * 3);
  tester.view.devicePixelRatio = 3;
  addTearDown(tester.view.reset);

  await tester.pumpWidget(MyApp(router: fixtureRouter(authService: auth)));
  // Let the login screen's entrance animation run out.
  await tester.pumpAndSettle();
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

    expect(find.text('EMAIL OR ID'), findsOneWidget);
    expect(find.text('Password'), findsOneWidget);
    expect(find.text('Forgot Key?'), findsOneWidget);
    expect(find.text('ENTER STABLE'), findsOneWidget);
    expect(find.text('REQUEST ACCESS'), findsOneWidget);
  });

  testWidgets('Enter Stable authenticates once both fields are filled', (
    WidgetTester tester,
  ) async {
    await pumpLogin(tester);

    await tester.enterText(find.byType(TextField).first, 'me@example.com');
    await tester.enterText(find.byType(TextField).last, 'hunter2');
    await tester.tap(find.text('ENTER STABLE'));
    await tester.pump();

    expect(find.text('AUTHENTICATING…'), findsOneWidget);

    await tester.pump(const Duration(seconds: 1));
    expect(find.text('SANCTUM UNLOCKED'), findsOneWidget);

    // The stable opens 650ms later. That navigation is not exercised here
    // because the stable's 3D viewer needs a WebView platform that
    // flutter_test does not register; LoginPage cancels the pending timer
    // on dispose, so the teardown below leaves nothing outstanding.
  });

  testWidgets('a refused sign-in says why and leaves the portal usable', (
    WidgetTester tester,
  ) async {
    await pumpLogin(tester, auth: FixtureAuthService(rejectPassword: 'nope'));

    await tester.enterText(find.byType(TextField).first, 'me@example.com');
    await tester.enterText(find.byType(TextField).last, 'nope');
    await tester.tap(find.text('ENTER STABLE'));
    await tester.pump(const Duration(seconds: 1));
    await tester.pump();

    expect(
      find.text('That email and password do not match a member.'),
      findsOneWidget,
    );
    expect(find.text('ENTER STABLE'), findsOneWidget);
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
}
