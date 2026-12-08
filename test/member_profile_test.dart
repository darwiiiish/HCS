import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hcs_app/main.dart';
import 'package:hcs_app/models/member.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'fixtures/fixture_app.dart';
import 'fixtures/fixture_auth_service.dart';

void main() {
  Map<String, dynamic> json([Map<String, dynamic> extra = const {}]) => {
    'id': 'm',
    'email': 'sara@example.com',
    'role': 'member',
    ...extra,
  };

  test('reads no plan: HCS sells nothing in the app, so it names none', () {
    final member = Member.fromJson(json({'plan': 'diagnosing'}));
    expect(member.email, 'sara@example.com');
  });

  group('when an admin changes the member', () {
    const signedIn = Member(id: 'member-1', email: 'sara@example.com');
    final moved = Member.fromJson({
      'id': 'member-1',
      'email': 'sara@example.com',
      'role': 'member',
      'fullName': 'Sara Haddad',
    });

    // A member who has already taken the Academy's tour.
    setUp(
      () => SharedPreferences.setMockInitialValues({
        'hcs.academySeen.${signedIn.id}': true,
      }),
    );

    Future<FixtureAuthService> pumpApp(WidgetTester tester) async {
      tester.view.physicalSize = const Size(390 * 3, 844 * 3);
      tester.view.devicePixelRatio = 3;
      addTearDown(tester.view.reset);
      final auth = FixtureAuthService(remembered: signedIn);
      await tester.pumpWidget(MyApp(router: fixtureRouter(authService: auth)));
      await tester.pumpAndSettle();
      return auth;
    }

    Future<void> openProfile(WidgetTester tester) async {
      await tester.tap(find.byIcon(Icons.menu).first);
      await tester.pumpAndSettle();
      await tester.tap(find.text('Profile'));
      await tester.pumpAndSettle();
    }

    testWidgets('the profile opened afterwards shows the new name', (
      tester,
    ) async {
      final auth = await pumpApp(tester);

      auth.hcsChanges(moved);
      await tester.pumpAndSettle();
      await openProfile(tester);

      expect(find.text('Sara Haddad'), findsWidgets);
    });

    testWidgets('a profile that is already open follows it', (tester) async {
      final auth = await pumpApp(tester);
      await openProfile(tester);
      expect(find.text('Sara Haddad'), findsNothing);

      auth.hcsChanges(moved);
      await tester.pumpAndSettle();

      expect(find.text('Sara Haddad'), findsWidgets);
    });
  });
}
