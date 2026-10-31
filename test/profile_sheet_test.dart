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
  MemberRole role = MemberRole.member,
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
      drawer: MemberDrawer(
        member: Member(id: 'm', email: _email, fullName: _name, role: role),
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
      MemberRole role = MemberRole.member,
    }) async {
      final auth = FixtureAuthService(rejectPassword: 'wrong');
      await _openProfile(
        tester,
        size,
        auth: auth,
        textScale: textScale,
        role: role,
      );
      await tester.ensureVisible(find.text('Delete account'));
      await tester.tap(find.text('Delete account'));
      await tester.pumpAndSettle();
      return auth;
    }

    Future<void> tryPassword(WidgetTester tester, String password) async {
      await tester.enterText(find.byType(TextField), password);
      await tester.pump();
      await tester.tap(find.text('Delete'));
      await tester.pump();
      await tester.pump();
    }

    testWidgets('asks for the password, and says how many tries are left', (
      tester,
    ) async {
      final auth = await openDialog(tester);
      expect(find.text('Delete your account?'), findsOneWidget);

      await tryPassword(tester, 'wrong');
      expect(
        find.text(
          'That is not your password. 2 tries left, then deleting waits an hour.',
        ),
        findsOneWidget,
      );
      await tryPassword(tester, 'wrong');
      expect(
        find.text(
          'That is not your password. 1 try left, then deleting waits an hour.',
        ),
        findsOneWidget,
      );
      expect(auth.accountDeleted, isFalse);
    });

    testWidgets('the third wrong password holds deleting back, counting down', (
      tester,
    ) async {
      final auth = await openDialog(tester);
      auth.deleteHold = const Duration(seconds: 90);
      for (var i = 0; i < 3; i++) {
        await tryPassword(tester, 'wrong');
      }
      expect(
        find.textContaining(
          'Too many wrong passwords. You can try again in 1:',
        ),
        findsOneWidget,
      );
      expect(tester.widget<TextField>(find.byType(TextField)).enabled, isFalse);
      final delete = find.ancestor(
        of: find.text('Delete'),
        matching: find.byType(TextButton),
      );
      expect(tester.widget<TextButton>(delete).onPressed, isNull);

      // Opened again, it still counts down.
      await tester.tap(find.text('Keep account'));
      await tester.pumpAndSettle();
      tester.firstState<ScaffoldState>(find.byType(Scaffold)).openDrawer();
      await tester.pumpAndSettle();
      await tester.tap(find.text('Profile'));
      await tester.pumpAndSettle();
      await tester.ensureVisible(find.text('Delete account'));
      await tester.tap(find.text('Delete account'));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 500));
      expect(find.textContaining('Too many wrong passwords'), findsOneWidget);
      expect(auth.accountDeleted, isFalse);
    });

    testWidgets('once the hold is over, the member may try again', (
      tester,
    ) async {
      final auth = await openDialog(tester);
      auth.deleteHold = const Duration(milliseconds: 1500);
      for (var i = 0; i < 3; i++) {
        await tryPassword(tester, 'wrong');
      }
      expect(find.textContaining('Too many wrong passwords'), findsOneWidget);
      await tester.runAsync(
        () => Future<void>.delayed(const Duration(milliseconds: 1600)),
      );
      await tester.pump(const Duration(seconds: 1));
      expect(find.textContaining('Too many wrong passwords'), findsNothing);

      await tryPassword(tester, 'password123');
      await tester.pumpAndSettle();
      expect(auth.accountDeleted, isTrue);
    });

    testWidgets('deletes it and returns to sign in', (tester) async {
      final auth = await openDialog(tester);
      await tester.enterText(find.byType(TextField), 'password123');
      await tester.pump();
      await tester.tap(find.text('Delete'));
      await tester.pumpAndSettle();
      expect(auth.accountDeleted, isTrue);
      expect(find.text('Sign in'), findsOneWidget);
      expect(
        find.textContaining('Contact HCS within 10 days to get it back'),
        findsOneWidget,
      );
    });

    testWidgets('survives being sent to sign in while deleting', (
      tester,
    ) async {
      final auth = await openDialog(tester);
      final navigator = tester.state<NavigatorState>(find.byType(Navigator));
      // As the app does when HCS's word that the session ended comes first.
      auth.whileDeleting = () async {
        navigator.pushNamedAndRemoveUntil(AppRoutes.login, (_) => false);
      };
      await tester.enterText(find.byType(TextField), 'password123');
      await tester.pump();
      await tester.tap(find.text('Delete'));
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull);
      expect(auth.accountDeleted, isTrue);
      expect(find.text('Sign in'), findsOneWidget);
    });

    testWidgets('tells an admin to use the admin website', (tester) async {
      final auth = await openDialog(tester, role: MemberRole.admin);
      expect(
        find.text(
          'This is an admin account. Admin accounts are deleted from the '
          'admin website, not from the app.',
        ),
        findsOneWidget,
      );
      expect(find.byType(TextField), findsNothing);
      await tester.tap(find.text('Close'));
      await tester.pumpAndSettle();
      expect(auth.accountDeleted, isFalse);
      expect(find.text('Delete your account?'), findsNothing);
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
