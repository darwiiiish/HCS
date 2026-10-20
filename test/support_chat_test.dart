import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hcs_app/data/stable_update.dart';
import 'package:hcs_app/l10n/app_localizations.dart';
import 'package:hcs_app/models/member.dart';
import 'package:hcs_app/models/support_chat.dart';
import 'package:hcs_app/screens/support_chat/chat_bubble.dart';
import 'package:hcs_app/screens/support_chat_screen.dart';
import 'package:hcs_app/utils/formatters.dart';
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
    expect(find.text('typing…'), findsNothing);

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

  testWidgets(
    'it reads like WhatsApp: the time in the bubble, support named above its messages',
    (tester) async {
      final repository = await _pumpChat(tester);
      await _write(tester, 'Hello');
      repository.answer('Hi! How can we help?');
      await tester.pumpAndSettle();

      expect(find.text('Today'), findsOneWidget);
      // The header, and once above support's run of two messages.
      expect(find.text('HCS Support'), findsNWidgets(2));
      final time = clockLabel(repository.support.last.createdAt);
      expect(
        find.descendant(of: find.byType(ChatBubble), matching: find.text(time)),
        findsNWidgets(3),
      );
    },
  );

  testWidgets("the member's messages tick sent, delivered, then seen in blue", (
    tester,
  ) async {
    final repository = await _pumpChat(tester);
    await _write(tester, 'Hello');
    expect(find.bySemanticsLabel('Sent'), findsOneWidget);

    repository.receiptAll(ReceiptStatus.delivered);
    await tester.pumpAndSettle();
    expect(find.bySemanticsLabel('Delivered'), findsOneWidget);

    repository.receiptAll(ReceiptStatus.seen);
    await tester.pumpAndSettle();
    expect(find.bySemanticsLabel('Seen'), findsOneWidget);
    final tick = tester.widget<Icon>(
      find.descendant(of: find.byType(TickIcon), matching: find.byType(Icon)),
    );
    expect(tick.color, seenBlue);
  });

  testWidgets('a message that could not be sent says so, and goes on a retry', (
    tester,
  ) async {
    final repository = await _pumpChat(tester);
    repository.failNextWrite = true;
    await _write(tester, 'Are you there?');
    expect(
      find.bySemanticsLabel('Not sent. Tap to try again.'),
      findsOneWidget,
    );
    expect(repository.support, isEmpty);

    await tester.tap(find.text('Are you there?'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Try again'));
    await tester.pumpAndSettle();
    expect(repository.support.first.text, 'Are you there?');
    expect(find.bySemanticsLabel('Sent'), findsOneWidget);
    expect(find.text('Are you there?'), findsOneWidget);
  });

  testWidgets('a long press answers a particular message', (tester) async {
    final repository = await _pumpChat(tester);
    await _write(tester, 'When is the farrier coming?');
    repository.answer('Thursday morning.');
    await tester.pumpAndSettle();

    await tester.longPress(find.text('Thursday morning.'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Reply'));
    await tester.pumpAndSettle();
    // Quoted above the box.
    expect(find.byType(QuoteCard), findsOneWidget);

    await _write(tester, 'What time exactly?');
    final sent = repository.support.last;
    expect(sent.replyTo?.text, 'Thursday morning.');
    // Quoted in the new bubble, and gone from above the box.
    expect(
      find.descendant(
        of: find.ancestor(
          of: find.text('What time exactly?'),
          matching: find.byType(ChatBubble),
        ),
        matching: find.byType(QuoteCard),
      ),
      findsOneWidget,
    );
    expect(find.byTooltip('Cancel reply'), findsNothing);
  });

  testWidgets('swiping a message answers it too', (tester) async {
    final repository = await _pumpChat(tester);
    await _write(tester, 'Hello');
    repository.answer('Hi there.');
    await tester.pumpAndSettle();

    await tester.drag(find.text('Hi there.'), const Offset(120, 0));
    await tester.pumpAndSettle();
    expect(find.byTooltip('Cancel reply'), findsOneWidget);

    await tester.tap(find.byTooltip('Cancel reply'));
    await tester.pumpAndSettle();
    expect(find.byTooltip('Cancel reply'), findsNothing);
  });

  testWidgets('any message takes a reaction, and the same one takes it off', (
    tester,
  ) async {
    final repository = await _pumpChat(tester);
    await _write(tester, 'Hello');
    repository.answer('Your horse looks great today.');
    await tester.pumpAndSettle();

    await tester.longPress(find.text('Your horse looks great today.'));
    await tester.pumpAndSettle();
    await tester.tap(find.bySemanticsLabel('React with ❤️'));
    await tester.pumpAndSettle();
    expect(repository.support.last.memberReaction, '❤️');
    expect(find.byType(ReactionPill), findsOneWidget);

    // Support reacts to the member's own message.
    repository.supportReacts(repository.support.first.id, '👍');
    await tester.pumpAndSettle();
    expect(find.byType(ReactionPill), findsNWidgets(2));

    await tester.longPress(find.text('Your horse looks great today.'));
    await tester.pumpAndSettle();
    await tester.tap(find.bySemanticsLabel('React with ❤️'));
    await tester.pumpAndSettle();
    expect(repository.support.last.memberReaction, isNull);
    expect(find.byType(ReactionPill), findsOneWidget);
  });
}
