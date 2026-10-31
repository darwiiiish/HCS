import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:hcs_app/main.dart';
import 'package:hcs_app/models/member.dart';
import 'package:hcs_app/screens/horse_dashboard_screen.dart';
import 'package:hcs_app/screens/horse_reports_screen.dart';
import 'package:hcs_app/screens/horse_selection_screen.dart';
import 'package:hcs_app/screens/support_chat_screen.dart';
import 'package:hcs_app/services/horse_alerts.dart';
import 'package:hcs_app/widgets/tour_target.dart';

import 'fixtures/fake_support_alerts.dart';
import 'fixtures/fixture_app.dart';
import 'fixtures/fixture_auth_service.dart';
import 'fixtures/fixture_horses.dart';

/// Firebase on a phone, with notifications tapped by the test.
class _FakePush implements PhonePush {
  _FakePush({this.launchedBy, this.supportAtLaunch = false});

  final HorseAlert? launchedBy;
  final bool supportAtLaunch;
  final taps = StreamController<HorseAlert>.broadcast();

  @override
  Future<bool> start() async => true;

  @override
  String get platform => 'android';

  @override
  Future<String?> signIn() async => 'token-1';

  @override
  Stream<String> get tokenRefreshed => const Stream.empty();

  @override
  Stream<HorseAlert> get tapped => taps.stream;

  @override
  Future<HorseAlert?> tappedAtLaunch() async => launchedBy;

  final supportTaps = StreamController<void>.broadcast();

  @override
  Stream<void> get supportTapped => supportTaps.stream;

  @override
  Future<bool> supportTappedAtLaunch() async => supportAtLaunch;
}

const _member = Member(
  id: 'member-1',
  email: 'sara@example.com',
  fullName: 'Sara El Masry',
);

final _first = kFixtureHorses[0];
final _second = kFixtureHorses[1];

/// Lets the app move on by [time]; the tour's ring never settles.
Future<void> _wait(
  WidgetTester tester, [
  Duration time = const Duration(milliseconds: 1500),
]) async {
  const frame = Duration(milliseconds: 50);
  for (var waited = Duration.zero; waited < time; waited += frame) {
    await tester.pump(frame);
  }
}

/// Opens the app on a remembered session, at the stable.
Future<void> _pumpApp(
  WidgetTester tester, {
  required _FakePush push,
  bool academySeen = true,
  FakeSupportAlerts? support,
}) async {
  SharedPreferences.setMockInitialValues({
    if (academySeen) 'hcs.academySeen.${_member.id}': true,
  });
  tester.view.physicalSize = const Size(390, 844) * 3;
  tester.view.devicePixelRatio = 3;
  addTearDown(tester.view.reset);
  await tester.pumpWidget(
    MyApp(
      router: fixtureRouter(
        authService: FixtureAuthService(remembered: _member),
      ),
      phonePush: push,
      supportAlerts: support ?? FakeSupportAlerts(),
    ),
  );
  await _wait(tester);
}

Future<void> _tap(WidgetTester tester, _FakePush push, HorseAlert alert) async {
  push.taps.add(alert);
  await _wait(tester);
}

NavigatorState _navigator(WidgetTester tester) =>
    tester.state<NavigatorState>(find.byType(Navigator).first);

Future<void> _back(WidgetTester tester) async {
  _navigator(tester).pop();
  await _wait(tester);
}

/// The horses of the dashboards and reports open, under the page on top too.
List<String> _pages(WidgetTester tester) => [
  for (final element
      in find
          .byWidgetPredicate(
            (w) => w is HorseDashboardScreen || w is HorseReportsScreen,
            skipOffstage: false,
          )
          .evaluate())
    switch (element.widget) {
      HorseDashboardScreen(:final horse) => 'dashboard ${horse.id}',
      HorseReportsScreen(:final horse) => 'reports ${horse.id}',
      _ => '',
    },
];

void main() {
  testWidgets('a report opens over its dashboard, which opens over the '
      'stable', (tester) async {
    final push = _FakePush();
    await _pumpApp(tester, push: push);

    await _tap(
      tester,
      push,
      HorseAlert(kind: HorseAlertKind.report, horseId: _second.id),
    );
    expect(_pages(tester), [
      'dashboard ${_second.id}',
      'reports ${_second.id}',
    ]);
    expect(find.byType(HorseReportsScreen), findsOneWidget);

    await _back(tester);
    expect(find.byType(HorseDashboardScreen), findsOneWidget);
    await _back(tester);
    expect(_pages(tester), isEmpty);
    expect(find.byType(HorseSelectionScreen), findsOneWidget);
  });

  testWidgets('closes the menu first, and leaves it closed on coming back', (
    tester,
  ) async {
    final push = _FakePush();
    await _pumpApp(tester, push: push);
    await tester.tap(find.byIcon(Icons.menu).last);
    await _wait(tester);
    expect(find.byType(Drawer), findsOneWidget);

    await _tap(
      tester,
      push,
      HorseAlert(kind: HorseAlertKind.vital, horseId: _first.id),
    );
    expect(find.byType(HorseDashboardScreen), findsOneWidget);
    await _back(tester);
    expect(find.byType(HorseSelectionScreen), findsOneWidget);
    expect(find.byType(Drawer), findsNothing);
  });

  testWidgets('another horse replaces the pages open, rather than piling '
      'onto them', (tester) async {
    final push = _FakePush();
    await _pumpApp(tester, push: push);
    await _tap(
      tester,
      push,
      HorseAlert(kind: HorseAlertKind.report, horseId: _first.id),
    );
    expect(_pages(tester), ['dashboard ${_first.id}', 'reports ${_first.id}']);

    await _tap(
      tester,
      push,
      HorseAlert(kind: HorseAlertKind.vital, horseId: _second.id),
    );
    expect(_pages(tester), ['dashboard ${_second.id}']);
    await _back(tester);
    expect(find.byType(HorseSelectionScreen), findsOneWidget);
    expect(_pages(tester), isEmpty);
  });

  testWidgets('opens the horse the app was launched with', (tester) async {
    final push = _FakePush(
      launchedBy: HorseAlert(kind: HorseAlertKind.vital, horseId: _second.id),
    );
    await _pumpApp(tester, push: push);

    expect(_pages(tester), ['dashboard ${_second.id}']);
    await _back(tester);
    expect(find.byType(HorseSelectionScreen), findsOneWidget);
  });

  testWidgets('calls off the Academy, which is offered again next time', (
    tester,
  ) async {
    final push = _FakePush();
    await _pumpApp(tester, push: push, academySeen: false);
    final tour = TourScope.find(tester.element(find.byType(Navigator).first))!;
    expect(tour.running, isTrue);

    await _tap(
      tester,
      push,
      HorseAlert(kind: HorseAlertKind.vital, horseId: _first.id),
    );
    expect(tour.running, isFalse);
    expect(find.byType(HorseDashboardScreen), findsOneWidget);
  });

  testWidgets("support's notification opens the chat over the page the "
      'member is on', (tester) async {
    final push = _FakePush();
    final support = FakeSupportAlerts();
    await _pumpApp(tester, push: push, support: support);
    await _tap(
      tester,
      push,
      HorseAlert(kind: HorseAlertKind.vital, horseId: _first.id),
    );

    support.tap!();
    await _wait(tester);
    expect(find.byType(SupportChatScreen), findsOneWidget);
    await _back(tester);
    expect(find.byType(HorseDashboardScreen), findsOneWidget);
  });

  testWidgets("support's notification that opened the app opens the chat", (
    tester,
  ) async {
    await _pumpApp(
      tester,
      push: _FakePush(),
      support: FakeSupportAlerts(launchedBy: true),
    );
    expect(find.byType(SupportChatScreen), findsOneWidget);
    await _back(tester);
    expect(find.byType(HorseSelectionScreen), findsOneWidget);
  });

  testWidgets("support's answer HCS sent while the app was away opens the "
      'chat when tapped', (tester) async {
    final push = _FakePush();
    await _pumpApp(tester, push: push);
    push.supportTaps.add(null);
    await _wait(tester);
    expect(find.byType(SupportChatScreen), findsOneWidget);
  });

  testWidgets("support's answer HCS sent that opened the closed app opens "
      'the chat', (tester) async {
    await _pumpApp(tester, push: _FakePush(supportAtLaunch: true));
    expect(find.byType(SupportChatScreen), findsOneWidget);
    await _back(tester);
    expect(find.byType(HorseSelectionScreen), findsOneWidget);
  });
}
