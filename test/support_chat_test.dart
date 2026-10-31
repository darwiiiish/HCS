import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:image_picker/image_picker.dart';
import 'package:hcs_app/data/stable_update.dart';
import 'package:hcs_app/l10n/app_localizations.dart';
import 'package:hcs_app/models/member.dart';
import 'package:hcs_app/models/support_chat.dart';
import 'package:hcs_app/screens/support_chat/chat_attachments.dart';
import 'package:hcs_app/screens/support_chat/chat_bubble.dart';
import 'package:hcs_app/screens/support_chat_screen.dart';
import 'package:hcs_app/utils/formatters.dart';
import 'package:hcs_app/widgets/member_drawer.dart';
import 'package:package_info_plus/package_info_plus.dart';

import 'fixtures/fixture_app.dart';
import 'fixtures/fixture_stable_repository.dart';

Future<FixtureStableRepository> _pumpChat(
  WidgetTester tester, {
  MediaPicker? picker,
}) async {
  final repository = FixtureStableRepository();
  await tester.pumpWidget(
    MaterialApp(
      localizationsDelegates: AppLocalizations.localizationsDelegates,
      supportedLocales: AppLocalizations.supportedLocales,
      home: SupportChatScreen(
        repository: repository,
        picker: picker ?? (_) async => null,
      ),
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
            member: Member(id: 'member-1', email: 'alice@hcs.test'),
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

  group('photos and videos', () {
    test('reads them from the chat as the API sends it', () {
      final chat = SupportChat.fromJson({
        'messages': [
          {
            'id': 'a',
            'fromSupport': false,
            'text': '',
            'createdAt': '2026-10-31T09:00:00.000Z',
            'status': 'sent',
            'replyTo': null,
            'reactions': {'member': null, 'support': null},
            'attachments': [
              {
                'kind': 'video',
                'contentType': 'video/mp4',
                'size': 4000,
                'url': '/support-files/x.mp4?exp=1&sig=s',
              },
              // A kind from a later API is left out.
              {
                'kind': 'audio',
                'contentType': 'audio/mp4',
                'size': 1,
                'url': '/y',
              },
            ],
          },
          {
            'id': 'b',
            'fromSupport': true,
            'text': 'Got it',
            'createdAt': '2026-10-31T09:01:00.000Z',
            'replyTo': {
              'id': 'a',
              'fromSupport': false,
              'text': '',
              'attachment': 'video',
            },
            'reactions': {'member': null, 'support': null},
            'attachments': <Object>[],
          },
        ],
      });
      final video = chat.messages.first.attachments.single;
      expect(video.kind, AttachmentKind.video);
      expect(video.url, '/support-files/x.mp4?exp=1&sig=s');
      expect(chat.messages.last.replyTo!.attachment, AttachmentKind.video);
    });

    /// A photo as the phone's library gives it.
    final photo = XFile.fromData(
      Uint8List.fromList([0xff, 0xd8, 0xff, 0xe0, ...List.filled(500, 1)]),
      name: 'hoof.jpg',
      path: '/picked/hoof.jpg',
      mimeType: 'image/jpeg',
    );
    final picked = <AttachmentSource>[];
    MediaPicker giving(XFile file) => (source) async {
      picked.add(source);
      return file;
    };

    setUp(picked.clear);

    /// Picks from the library through the composer's button.
    Future<void> attach(WidgetTester tester) async {
      await tester.tap(find.byTooltip('Send a photo or video'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Photo or video from your library'));
      await tester.pumpAndSettle();
    }

    testWidgets('sends a photo with what was written in the box under it', (
      tester,
    ) async {
      final repository = await _pumpChat(tester, picker: giving(photo));
      await tester.enterText(find.byType(TextField), 'His hoof today');
      await attach(tester);
      expect(picked, [AttachmentSource.library]);
      // The preview, with the words carried over to go under it.
      expect(
        find.descendant(
          of: find.byType(BottomSheet),
          matching: find.widgetWithText(TextField, 'His hoof today'),
        ),
        findsOneWidget,
      );

      await tester.tap(find.byKey(const ValueKey('support-send-file')));
      await tester.pumpAndSettle();
      expect(repository.sentFiles.single.name, 'hoof.jpg');
      expect(repository.support.first.text, 'His hoof today');
      expect(
        repository.support.first.attachments.single.kind,
        AttachmentKind.image,
      );
      expect(find.byType(ChatMedia), findsOneWidget);
      expect(find.text('His hoof today'), findsOneWidget);
      // The box is empty again.
      expect(
        tester.widget<TextField>(find.byType(TextField)).controller!.text,
        isEmpty,
      );
    });

    testWidgets('takes a photo with the camera too', (tester) async {
      final repository = await _pumpChat(tester, picker: giving(photo));
      await tester.tap(find.byTooltip('Send a photo or video'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Take a photo'));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const ValueKey('support-send-file')));
      await tester.pumpAndSettle();
      expect(picked, [AttachmentSource.camera]);
      expect(repository.sentFiles, hasLength(1));
      expect(repository.support.first.text, isEmpty);
    });

    testWidgets('a video over 5 MB is not sent, and says why', (tester) async {
      final big = XFile.fromData(
        Uint8List(5 * 1024 * 1024 + 1),
        name: 'ride.mp4',
        path: '/picked/ride.mp4',
        mimeType: 'video/mp4',
      );
      final repository = await _pumpChat(tester, picker: giving(big));
      await attach(tester);
      expect(
        find.text('This is 5.1 MB. Photos and videos can be up to 5 MB.'),
        findsOneWidget,
      );
      expect(find.byKey(const ValueKey('support-send-file')), findsNothing);
      expect(repository.sentFiles, isEmpty);
    });

    testWidgets('only photos and videos can be sent', (tester) async {
      final pdf = XFile.fromData(
        Uint8List.fromList('%PDF-1.7'.codeUnits),
        name: 'invoice.pdf',
        path: '/picked/invoice.pdf',
      );
      final repository = await _pumpChat(tester, picker: giving(pdf));
      await attach(tester);
      expect(find.text('Only photos and videos can be sent.'), findsOneWidget);
      expect(repository.sentFiles, isEmpty);
    });

    testWidgets('backing out of the preview sends nothing', (tester) async {
      final repository = await _pumpChat(tester, picker: giving(photo));
      await attach(tester);
      await tester.tapAt(const Offset(20, 20));
      await tester.pumpAndSettle();
      expect(repository.sentFiles, isEmpty);
      expect(find.byType(ChatMedia), findsNothing);
    });

    testWidgets('a photo that could not be sent goes again on a retry', (
      tester,
    ) async {
      final repository = await _pumpChat(tester, picker: giving(photo));
      repository.failNextWrite = true;
      await attach(tester);
      await tester.tap(find.byKey(const ValueKey('support-send-file')));
      await tester.pumpAndSettle();
      expect(
        find.bySemanticsLabel('Not sent. Tap to try again.'),
        findsOneWidget,
      );
      expect(find.byType(ChatMedia), findsOneWidget);

      await tester.tap(find.byType(ChatMedia));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Try again'));
      await tester.pumpAndSettle();
      expect(repository.sentFiles, hasLength(1));
      expect(find.byType(ChatMedia), findsOneWidget);
      expect(find.bySemanticsLabel('Sent'), findsOneWidget);
    });

    testWidgets('an answer to a photo names it in the quote', (tester) async {
      final repository = await _pumpChat(tester, picker: giving(photo));
      await attach(tester);
      await tester.tap(find.byKey(const ValueKey('support-send-file')));
      await tester.pumpAndSettle();
      repository.answer('Looks fine.', replyToId: repository.support.first.id);
      await tester.pumpAndSettle();
      expect(find.text('Photo'), findsOneWidget);
      expect(find.byIcon(Icons.photo_outlined), findsOneWidget);
    });
  });
}
