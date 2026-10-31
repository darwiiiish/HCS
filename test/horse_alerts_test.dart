import 'dart:async';

import 'package:flutter_test/flutter_test.dart';
import 'package:hcs_app/models/horse.dart';
import 'package:hcs_app/models/member.dart';
import 'package:hcs_app/services/horse_alerts.dart';

import 'fixtures/fixture_auth_service.dart';
import 'fixtures/fixture_horses.dart';
import 'fixtures/fixture_stable_repository.dart';

/// Firebase on a phone, as far as the app can tell.
class _FakePush implements PhonePush {
  _FakePush({this.available = true, this.launchedBy});

  final bool available;
  final HorseAlert? launchedBy;
  final refreshed = StreamController<String>.broadcast();
  final taps = StreamController<HorseAlert>.broadcast();
  String token = 'token-1';
  int signIns = 0;

  @override
  Future<bool> start() async => available;

  @override
  String get platform => 'android';

  @override
  Future<String?> signIn() async {
    signIns++;
    return token;
  }

  @override
  Stream<String> get tokenRefreshed => refreshed.stream;

  @override
  Stream<HorseAlert> get tapped => taps.stream;

  @override
  Future<HorseAlert?> tappedAtLaunch() async => launchedBy;

  final bool supportAtLaunch = false;

  final supportTaps = StreamController<void>.broadcast();

  @override
  Stream<void> get supportTapped => supportTaps.stream;

  @override
  Future<bool> supportTappedAtLaunch() async => supportAtLaunch;
}

void main() {
  late FixtureStableRepository repository;
  late FixtureAuthService auth;
  late List<String> opened;

  HorseAlerts alertsWith(_FakePush push) {
    final alerts = HorseAlerts(
      repository: repository,
      auth: auth,
      push: push,
      open: (alert, Horse horse, Member member) =>
          opened.add('${alert.kind.name} ${horse.name} for ${member.id}'),
    );
    addTearDown(alerts.dispose);
    return alerts;
  }

  Future<void> signIn() => auth.signIn(login: 'alice@hcs.test', password: 'pw');

  setUp(() {
    repository = FixtureStableRepository();
    auth = FixtureAuthService(delay: Duration.zero);
    opened = [];
  });

  final horse = kFixtureHorses.first;

  test('reads what a notification is about from its data', () {
    expect(
      HorseAlert.fromData({'type': 'vital', 'vital': 'care', 'horseId': 'h1'}),
      const HorseAlert(kind: HorseAlertKind.vital, horseId: 'h1'),
    );
    expect(
      HorseAlert.fromData({'type': 'report', 'horseId': 'h1', 'date': 'x'}),
      const HorseAlert(kind: HorseAlertKind.report, horseId: 'h1'),
    );
    expect(HorseAlert.fromData({'type': 'support'}), isNull);
    expect(HorseAlert.fromData({'type': 'vital'}), isNull);
    const alert = HorseAlert(kind: HorseAlertKind.report, horseId: 'h1');
    expect(HorseAlert.fromPayload(alert.toPayload()), alert);
    expect(HorseAlert.fromPayload('not json'), isNull);
    expect(HorseAlert.fromPayload(null), isNull);
  });

  test('registers the phone for whoever signs in, once per sign-in', () async {
    final push = _FakePush();
    await alertsWith(push).start();
    expect(repository.phones, isEmpty);

    await signIn();
    await pumpEventQueue();
    expect(repository.phones, {'token-1': 'android'});

    // A change of language is the same member: not registered again.
    auth.hcsChanges(const Member(id: 'member-1', email: 'alice@hcs.test'));
    await pumpEventQueue();
    expect(push.signIns, 1);

    // Firebase renews the token: HCS is told the new one.
    push.refreshed.add('token-2');
    await pumpEventQueue();
    expect(repository.phones.keys, contains('token-2'));
  });

  test('does nothing where there is no Firebase', () async {
    final push = _FakePush(available: false);
    await alertsWith(push).start();
    await signIn();
    await pumpEventQueue();
    expect(push.signIns, 0);
    expect(repository.phones, isEmpty);
  });

  test('opens the horse a tapped notification is about', () async {
    final push = _FakePush();
    await alertsWith(push).start();
    await signIn();
    await pumpEventQueue();

    push.taps.add(HorseAlert(kind: HorseAlertKind.vital, horseId: horse.id));
    await pumpEventQueue();
    push.taps.add(HorseAlert(kind: HorseAlertKind.report, horseId: horse.id));
    await pumpEventQueue();
    expect(opened, [
      'vital ${horse.name} for member-1',
      'report ${horse.name} for member-1',
    ]);

    // A horse no longer theirs opens nothing.
    push.taps.add(
      const HorseAlert(kind: HorseAlertKind.vital, horseId: 'sold'),
    );
    await pumpEventQueue();
    expect(opened, hasLength(2));
  });

  test(
    'opens the notification the app was launched with once signed in',
    () async {
      final push = _FakePush(
        launchedBy: HorseAlert(kind: HorseAlertKind.report, horseId: horse.id),
      );
      await alertsWith(push).start();
      await pumpEventQueue();
      // The remembered session is still being picked back up.
      expect(opened, isEmpty);

      await signIn();
      await pumpEventQueue();
      expect(opened, ['report ${horse.name} for member-1']);
    },
  );

  test(
    'reaches the phone once HCS has its token, until the session ends',
    () async {
      final push = _FakePush();
      final alerts = alertsWith(push);
      await alerts.start();
      expect(alerts.reachesPhone, isFalse);
      await signIn();
      await pumpEventQueue();
      expect(alerts.reachesPhone, isTrue);

      auth.endSession();
      await pumpEventQueue();
      expect(alerts.reachesPhone, isFalse);
    },
  );

  test('waits for the next sign-in after HCS ends the session', () async {
    final push = _FakePush();
    await alertsWith(push).start();
    await signIn();
    await pumpEventQueue();
    auth.endSession();
    await pumpEventQueue();

    push.taps.add(HorseAlert(kind: HorseAlertKind.vital, horseId: horse.id));
    await pumpEventQueue();
    expect(opened, isEmpty);

    await signIn();
    await pumpEventQueue();
    expect(opened, ['vital ${horse.name} for member-1']);
    // Registered again for the new session.
    expect(push.signIns, 2);
  });
}
