import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hcs_app/l10n/app_localizations.dart';
import 'package:hcs_app/screens/messages_screen.dart';

import 'fixtures/fixture_app.dart';
import 'fixtures/fixture_stable_repository.dart';

Future<FixtureStableRepository> _pumpMessages(WidgetTester tester) async {
  final repository = FixtureStableRepository();
  await tester.pumpWidget(
    MaterialApp(
      localizationsDelegates: AppLocalizations.localizationsDelegates,
      supportedLocales: AppLocalizations.supportedLocales,
      onGenerateRoute: fixtureRouter(repository: repository).onGenerateRoute,
      home: MessagesScreen(repository: repository),
    ),
  );
  await tester.pumpAndSettle();
  return repository;
}

void main() {
  testWidgets('a member writes to the club and reads its answer', (
    tester,
  ) async {
    final repository = await _pumpMessages(tester);
    expect(find.textContaining('No messages yet'), findsOneWidget);

    await tester.tap(find.text('New message'));
    await tester.pumpAndSettle();

    // Nothing is sent until both boxes are filled in.
    await tester.tap(find.text('Send'));
    await tester.pumpAndSettle();
    expect(find.text('Write something here'), findsNWidgets(2));
    expect(repository.inbox, isEmpty);

    await tester.enterText(find.byType(TextFormField).at(0), 'Farrier');
    await tester.enterText(
      find.byType(TextFormField).at(1),
      'When is the farrier coming?',
    );
    await tester.tap(find.text('Send'));
    await tester.pumpAndSettle();

    // The conversation takes the new message's place.
    expect(repository.inbox.single.subject, 'Farrier');
    expect(find.text('Farrier'), findsOneWidget);
    expect(find.text('When is the farrier coming?'), findsOneWidget);

    // The club answers while the conversation is open.
    repository.answer(repository.inbox.single.id, 'Thursday morning.');
    await tester.pumpAndSettle();
    expect(find.text('Thursday morning.'), findsOneWidget);

    // And the member writes back.
    await tester.enterText(find.byType(TextField).last, 'Thank you!');
    await tester.tap(find.byTooltip('Send'));
    await tester.pumpAndSettle();
    expect(find.text('Thank you!'), findsOneWidget);
    expect(repository.inbox.single.messages, hasLength(3));

    // Back in the list, the conversation is there, already read.
    await tester.pageBack();
    await tester.pumpAndSettle();
    expect(find.text('Farrier'), findsOneWidget);
    expect(find.textContaining('New answer'), findsNothing);
  });

  testWidgets('an answer the member has not read stands out', (tester) async {
    final repository = await _pumpMessages(tester);
    final started = await repository.startConversation(
      subject: 'Livery',
      message: 'Is there room?',
    );
    repository.answer(started.id, 'Yes, from next month.');
    await tester.pumpAndSettle();

    expect(find.text('New answer: Yes, from next month.'), findsOneWidget);

    await tester.tap(find.text('Livery'));
    await tester.pumpAndSettle();
    await tester.pageBack();
    await tester.pumpAndSettle();
    expect(find.text('Yes, from next month.'), findsOneWidget);
    expect(find.textContaining('New answer'), findsNothing);
  });
}
