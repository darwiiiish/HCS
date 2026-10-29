import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hcs_app/l10n/app_localizations.dart';
import 'package:hcs_app/models/member.dart';
import 'package:hcs_app/navigation/app_routes.dart';
import 'package:hcs_app/services/auth_scope.dart';
import 'package:hcs_app/services/auth_service.dart';
import 'package:hcs_app/widgets/member_drawer.dart';
import 'package:package_info_plus/package_info_plus.dart';

import 'fixtures/fixture_auth_service.dart';

const _name = 'Abdelrahman Mamdouh Abdelrahman Mamdouh';
const _email = 'abdelrahmandarwish27.with.a.very.long.address@gmail.com';

Future<void> _openProfile(
  WidgetTester tester,
  Size size, {
  AuthService? auth,
  double textScale = 1,
}) async {
  tester.view
    ..devicePixelRatio = 2
    ..physicalSize = size * 2;
  addTearDown(tester.view.reset);
  PackageInfo.setMockInitialValues(
    appName: 'HCS',
    packageName: 'hcs',
    version: '1.0.0',
    buildNumber: '1',
    buildSignature: '',
  );
  final scaffold = GlobalKey<ScaffoldState>();
  final app = MaterialApp(
    localizationsDelegates: AppLocalizations.localizationsDelegates,
    supportedLocales: AppLocalizations.supportedLocales,
    builder: (context, child) => MediaQuery(
      data: MediaQuery.of(context)
          .copyWith(textScaler: TextScaler.linear(textScale)),
      child: child!,
    ),
    routes: {AppRoutes.login: (_) => const Scaffold(body: Text('Sign in'))},
    home: Scaffold(
      key: scaffold,
      drawer: const MemberDrawer(
        member: Member(id: 'm', email: _email, fullName: _name),
      ),
      body: const SizedBox.expand(),
    ),
  );
  await tester.pumpWidget(
    auth == null ? app : AuthScope(auth: auth, child: app),
  );
  scaffold.currentState!.openDrawer();
  await tester.pumpAndSettle();
  await tester.tap(find.text('Profile'));
  await tester.pumpAndSettle();
}

void main() {
  for (final size in const [Size(360, 780), Size(320, 568)]) {
    testWidgets('the profile shows the whole name and email, on ${size.width}', (
      tester,
    ) async {
      await _openProfile(tester, size);

      // The name appears twice (under the picture and in the row), both whole.
      expect(find.text(_name), findsNWidgets(2));
      final email = find.text(_email);
      expect(email, findsOneWidget);
      final paragraph = tester.renderObject<RenderParagraph>(email);
      expect(paragraph.didExceedMaxLines, isFalse);
      expect(paragraph.maxLines, isNull);
      expect(tester.takeException(), isNull);
    });
  }

  group('deleting the account', () {
    Future<FixtureAuthService> openDialog(
      WidgetTester tester, {
      Size size = const Size(360, 780),
      double textScale = 1,
    }) async {
      final auth = FixtureAuthService(rejectPassword: 'wrong');
      await _openProfile(tester, size, auth: auth, textScale: textScale);
      await tester.ensureVisible(find.text('Delete account'));
      await tester.tap(find.text('Delete account'));
      await tester.pumpAndSettle();
      return auth;
    }

    testWidgets('asks for the password, and says when it is wrong', (
      tester,
    ) async {
      final auth = await openDialog(tester);
      expect(find.text('Delete your account?'), findsOneWidget);

      await tester.enterText(find.byType(TextField), 'wrong');
      await tester.pump();
      await tester.tap(find.text('Delete'));
      await tester.pumpAndSettle();
      expect(find.text('That is not your password.'), findsOneWidget);
      expect(auth.accountDeleted, isFalse);
    });

    testWidgets('deletes it and returns to sign in', (tester) async {
      final auth = await openDialog(tester);
      await tester.enterText(find.byType(TextField), 'password123');
      await tester.pump();
      await tester.tap(find.text('Delete'));
      await tester.pumpAndSettle();
      expect(auth.accountDeleted, isTrue);
      expect(find.text('Sign in'), findsOneWidget);
      expect(find.text('Your account has been deleted.'), findsOneWidget);
    });

    testWidgets('keeps it when the member changes their mind', (tester) async {
      final auth = await openDialog(tester);
      await tester.tap(find.text('Keep account'));
      await tester.pumpAndSettle();
      expect(auth.accountDeleted, isFalse);
      expect(find.text('Delete your account?'), findsNothing);
    });

    testWidgets('fits a small phone at large text sizes', (tester) async {
      await openDialog(tester, size: const Size(320, 568), textScale: 2);
      expect(find.text('Delete your account?'), findsOneWidget);
      expect(tester.takeException(), isNull);
    });
  });
}
