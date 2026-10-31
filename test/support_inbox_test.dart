import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hcs_app/l10n/app_localizations.dart';
import 'package:hcs_app/models/member.dart';
import 'package:hcs_app/navigation/app_routes.dart';
import 'package:hcs_app/screens/support_chat_screen.dart';
import 'package:hcs_app/services/support_inbox.dart';
import 'package:hcs_app/widgets/member_drawer.dart';
import 'package:hcs_app/widgets/support_badge.dart';
import 'package:package_info_plus/package_info_plus.dart';

import 'fixtures/fake_support_alerts.dart';
import 'fixtures/fixture_app.dart';
import 'fixtures/fixture_auth_service.dart';
import 'fixtures/fixture_stable_repository.dart';

/// A screen with the menu button and the menu, as the stable has them,
/// with the inbox the app puts over everything.
class _Harness {
  _Harness({this.phoneNotified = false});

  /// Whether HCS notifies this phone itself, through Firebase.
  bool phoneNotified;
  final repository = FixtureStableRepository();
  final auth = FixtureAuthService();
  final alerts = FakeSupportAlerts();
  final navigator = GlobalKey<NavigatorState>();
  final scaffold = GlobalKey<ScaffoldState>();
  late final inbox = SupportInbox(
    repository: repository,
    auth: auth,
    alerts: alerts,
    strings: () => lookupAppLocalizations(const Locale('en')),
    openChat: () => navigator.currentState?.openSupport(),
    phoneNotified: () => phoneNotified,
  );

  Future<void> pump(WidgetTester tester) async {
    PackageInfo.setMockInitialValues(
      appName: 'HCS',
      packageName: 'hcs',
      version: '1.0.0',
      buildNumber: '1',
      buildSignature: '',
    );
    inbox.start();
    addTearDown(inbox.dispose);
    await tester.pumpWidget(
      SupportInboxScope(
        inbox: inbox,
        child: MaterialApp(
          navigatorKey: navigator,
          localizationsDelegates: AppLocalizations.localizationsDelegates,
          supportedLocales: AppLocalizations.supportedLocales,
          onGenerateRoute: fixtureRouter(repository: repository)
              .onGenerateRoute,
          home: Scaffold(
            key: scaffold,
            drawer: const MemberDrawer(
              member: Member(id: 'member-1', email: 'alice@hcs.test'),
            ),
            body: Center(
              child: SupportBadge(
                child: IconButton(
                  icon: const Icon(Icons.menu),
                  onPressed: () => scaffold.currentState!.openDrawer(),
                ),
              ),
            ),
          ),
        ),
      ),
    );
    // The fixture lets anyone in after a second.
    final signedIn = auth.signIn(
      login: 'alice@hcs.test',
      password: 'password123',
    );
    await tester.pump(auth.delay);
    await signedIn;
    await tester.pumpAndSettle();
  }

  /// The member has written to support, and read the automatic answer.
  Future<void> wroteToSupport(WidgetTester tester) async {
    await repository.writeToSupport('Hello');
    await tester.pumpAndSettle();
  }
}

/// The text on the red counter on the menu button, or null without one.
String? _menuCount(WidgetTester tester) {
  // Under the chat, while it is open.
  final badge = tester.widget<Badge>(find.byType(Badge, skipOffstage: false));
  return badge.isLabelVisible ? (badge.label! as Text).data : null;
}

void main() {
  testWidgets(
    "a new answer counts on the menu button and on Support, and notifies",
    (tester) async {
      final h = _Harness();
      await h.pump(tester);
      await h.wroteToSupport(tester);
      expect(_menuCount(tester), isNull);

      h.repository.answer('Thursday morning.');
      await tester.pumpAndSettle();
      expect(_menuCount(tester), '1');
      expect(h.alerts.shown, ['HCS Support: Thursday morning. (1)']);

      h.repository.answer('At 9.');
      await tester.pumpAndSettle();
      expect(_menuCount(tester), '2');
      expect(h.alerts.shown.last, 'HCS Support: At 9. (2)');

      h.scaffold.currentState!.openDrawer();
      await tester.pumpAndSettle();
      expect(
        find.descendant(
          of: find.byType(SupportCount),
          matching: find.text('2'),
        ),
        findsOneWidget,
      );
      expect(
        // Read out with the row's name.
        find.bySemanticsLabel(RegExp('2 unread messages from HCS Support')),
        findsOneWidget,
      );
    },
  );

  testWidgets(
    'opening the chat clears the counters, and nothing is notified while it is open',
    (tester) async {
      final h = _Harness();
      await h.pump(tester);
      await h.wroteToSupport(tester);
      h.repository.answer('Thursday morning.');
      await tester.pumpAndSettle();
      expect(_menuCount(tester), '1');

      h.scaffold.currentState!.openDrawer();
      await tester.pumpAndSettle();
      await tester.tap(find.text('Support'));
      await tester.pumpAndSettle();
      expect(find.byType(SupportChatScreen), findsOneWidget);
      expect(_menuCount(tester), isNull);

      h.repository.answer('See you then.');
      await tester.pumpAndSettle();
      expect(h.alerts.shown, hasLength(1));
      expect(find.text('See you then.'), findsOneWidget);

      await tester.pageBack();
      await tester.pumpAndSettle();
      expect(_menuCount(tester), isNull);
    },
  );

  testWidgets('tapping the notification opens the chat', (tester) async {
    final h = _Harness();
    await h.pump(tester);
    await h.wroteToSupport(tester);
    h.repository.answer('Thursday morning.');
    await tester.pumpAndSettle();

    h.alerts.tap!();
    await tester.pumpAndSettle();
    expect(find.byType(SupportChatScreen), findsOneWidget);
    expect(find.text('Thursday morning.'), findsOneWidget);
  });

  testWidgets('answers from before signing in count, but are not notified', (
    tester,
  ) async {
    final h = _Harness();
    await h.repository.writeToSupport('Hello');
    h.repository.answer('Answered while you were away.');
    await h.pump(tester);
    expect(_menuCount(tester), '1');
    expect(h.alerts.shown, isEmpty);
  });

  testWidgets('HCS ending the session clears the counters', (tester) async {
    final h = _Harness();
    await h.pump(tester);
    await h.wroteToSupport(tester);
    h.repository.answer('Thursday morning.');
    await tester.pumpAndSettle();
    expect(_menuCount(tester), '1');

    h.auth.endSession();
    await tester.pumpAndSettle();
    expect(_menuCount(tester), isNull);
  });

  testWidgets(
    'with HCS notifying the phone itself, notifies only while the app is in '
    'front, so the phone does not show an answer twice',
    (tester) async {
      final h = _Harness(phoneNotified: true);
      await h.pump(tester);
      await h.wroteToSupport(tester);

      h.repository.answer('Thursday morning.');
      await tester.pumpAndSettle();
      expect(h.alerts.shown, ['HCS Support: Thursday morning. (1)']);

      h.inbox.didChangeAppLifecycleState(AppLifecycleState.paused);
      h.repository.answer('At 9.');
      await tester.pumpAndSettle();
      // The phone shows HCS's own notification of it.
      expect(h.alerts.shown, hasLength(1));
      expect(_menuCount(tester), '2');
    },
  );

  testWidgets("tapping HCS's own notification opens the chat", (tester) async {
    final h = _Harness(phoneNotified: true);
    await h.pump(tester);
    h.inbox.notificationTapped();
    await tester.pumpAndSettle();
    expect(find.byType(SupportChatScreen), findsOneWidget);
  });
}
