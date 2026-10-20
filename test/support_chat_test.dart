import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hcs_app/data/stable_update.dart';
import 'package:hcs_app/l10n/app_localizations.dart';
import 'package:hcs_app/models/member.dart';
import 'package:hcs_app/screens/support_chat_screen.dart';
import 'package:hcs_app/widgets/member_drawer.dart';
import 'package:package_info_plus/package_info_plus.dart';

import 'fixtures/fixture_app.dart';
import 'fixtures/fixture_stable_repository.dart';

Future<FixtureStableRepository> _pumpChat(WidgetTester tester) async {
  final repository = FixtureStableRepository();
  await tester.pumpWidget(
    MaterialApp(
      localizationsDelegates: AppLocalizations.localizationsDelegates,
      supportedLocales: AppLocalizations.supportedLocales,
      home: SupportChatScreen(repository: repository),
    ),
  );
  await tester.pumpAndSettle();
  return repository;
}

Future<void> _write(WidgetTester tester, String text) async {
  await tester.enterText(find.byType(TextField), text);
  await tester.tap(find.byTooltip('Send'));
  await tester.pumpAndSettle();
}

void main() {
  testWidgets('the menu opens the support chat in one tap', (tester) async {
    PackageInfo.setMockInitialValues(
      appName: 'HCS',
      packageName: 'hcs',
      version: '1.0.0',
      buildNumber: '1',
      buildSignature: '',
    );
    final repository = FixtureStableRepository();
    final scaffold = GlobalKey<ScaffoldState>();
    await tester.pumpWidget(
      MaterialApp(
        localizationsDelegates: AppLocalizations.localizationsDelegates,
        supportedLocales: AppLocalizations.supportedLocales,
        onGenerateRoute: fixtureRouter(repository: repository).onGenerateRoute,
        home: Scaffold(
          key: scaffold,
          drawer: const MemberDrawer(
            member: Member(id: 'member-1', email: 'alice@club.test'),
          ),
          body: const SizedBox.expand(),
        ),
      ),
    );
    scaffold.currentState!.openDrawer();
    await tester.pumpAndSettle();

    await tester.tap(find.text('Support'));
    await tester.pumpAndSettle();
    expect(find.byType(SupportChatScreen), findsOneWidget);
    expect(find.text('HCS Support'), findsOneWidget);
  });

  testWidgets('a member writes to support and is told it arrived', (
    tester,
  ) async {
    final repository = await _pumpChat(tester);
    expect(find.textContaining('How can we help?'), findsOneWidget);

    // Nothing is sent from an empty box.
    await _write(tester, '   ');
    expect(repository.support, isEmpty);

    await _write(tester, 'When is the farrier coming?');
    expect(find.text('When is the farrier coming?'), findsOneWidget);
    expect(
      find.text(FixtureStableRepository.supportReceivedText),
      findsOneWidget,
    );
    expect(find.byType(TextField), findsOneWidget);
    expect(
      tester.widget<TextField>(find.byType(TextField)).controller!.text,
      isEmpty,
    );

    // The next message joins the conversation, with no second automatic
    // answer.
    await _write(tester, 'In the morning, if possible.');
    expect(repository.support.map((m) => m.fromSupport), [false, true, false]);
  });

  testWidgets("support's answer arrives live", (tester) async {
    final repository = await _pumpChat(tester);
    await _write(tester, 'Is there room for a second horse?');

    repository.answer('Yes, from next month.');
    await tester.pumpAndSettle();
    expect(find.text('Yes, from next month.'), findsOneWidget);
  });

  testWidgets('support typing shows until the answer arrives', (tester) async {
    final repository = await _pumpChat(tester);
    expect(find.text('We answer here in the app'), findsOneWidget);

    repository.push(const SupportTyping());
    // The dots keep moving, so the frame never settles.
    await tester.pump(const Duration(milliseconds: 300));
    expect(find.text('typing…'), findsOneWidget);
    expect(find.bySemanticsLabel('HCS Support is typing'), findsOneWidget);

    repository.answer('Thursday morning.');
    await tester.pumpAndSettle();
    expect(find.text('typing…'), findsNothing);
    expect(find.text('Thursday morning.'), findsOneWidget);
  });

  testWidgets('support typing fades when it is not repeated', (tester) async {
    final repository = await _pumpChat(tester);
    repository.push(const SupportTyping());
    await tester.pump(const Duration(seconds: 1));
    expect(find.text('typing…'), findsOneWidget);

    await tester.pump(const Duration(seconds: 6));
    await tester.pumpAndSettle();
    expect(find.text('typing…'), findsNothing);
  });

  testWidgets("the member's typing reaches support, a few times a minute", (
    tester,
  ) async {
    final repository = await _pumpChat(tester);
    await tester.enterText(find.byType(TextField), 'H');
    await tester.enterText(find.byType(TextField), 'He');
    await tester.enterText(find.byType(TextField), 'Hel');
    expect(repository.typingPings, 1);
  });
}
