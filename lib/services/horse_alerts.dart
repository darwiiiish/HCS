import 'dart:async';
import 'dart:convert';

import 'package:flutter/foundation.dart';

import '../data/stable_repository.dart';
import '../models/horse.dart';
import '../models/member.dart';
import 'auth_service.dart';

/// What a notification from HCS about a horse is about.
enum HorseAlertKind {
  /// One of the four vitals reached 100% today: opens the horse's dashboard.
  vital,

  /// The day's report is filed: opens the horse's reports.
  report,
}

/// A notification from HCS about one of the member's horses, as its data
/// says: what it is about, and which horse.
class HorseAlert {
  const HorseAlert({required this.kind, required this.horseId});

  /// Null for data that is not about a horse.
  static HorseAlert? fromData(Map<String, dynamic> data) {
    final horseId = data['horseId'];
    final kind = HorseAlertKind.values
        .where((k) => k.name == data['type'])
        .firstOrNull;
    if (kind == null || horseId is! String) return null;
    return HorseAlert(kind: kind, horseId: horseId);
  }

  /// [fromData] of a notification's payload, as [toPayload] wrote it.
  static HorseAlert? fromPayload(String? payload) {
    if (payload == null) return null;
    try {
      return fromData(jsonDecode(payload) as Map<String, dynamic>);
    } on FormatException {
      return null;
    } on TypeError {
      return null;
    }
  }

  final HorseAlertKind kind;
  final String horseId;

  String toPayload() => jsonEncode({'type': kind.name, 'horseId': horseId});

  @override
  bool operator ==(Object other) =>
      other is HorseAlert && other.kind == kind && other.horseId == horseId;

  @override
  int get hashCode => Object.hash(kind, horseId);
}

/// The phone's side of HCS's notifications: Firebase Cloud Messaging on a
/// phone ([FirebasePhonePush]), a fake in the tests.
abstract interface class PhonePush {
  /// Sets up; false where there are no notifications from HCS (the desktop
  /// preview, the web, or a build without a Firebase project).
  Future<bool> start();

  /// `android` or `ios`, as HCS files the phone.
  String get platform;

  /// Asks, once, whether the app may notify, and gives the phone's token
  /// for HCS to send to; null when there is none to be had.
  Future<String?> signIn();

  /// A new token for the phone, which HCS sends to from now on.
  Stream<String> get tokenRefreshed;

  /// Each notification about a horse the member taps.
  Stream<HorseAlert> get tapped;

  /// The notification the member opened the app with, if any.
  Future<HorseAlert?> tappedAtLaunch();

  /// Each of support's answers the member taps, sent by HCS while the app
  /// was in the background or closed: the chat is to open.
  Stream<void> get supportTapped;

  /// Whether the member opened the app by tapping one of support's answers.
  Future<bool> supportTappedAtLaunch();
}

/// HCS's notifications about the member's horses: a vital at 100%, the
/// daily report ready. They are sent by HCS and shown by the phone even
/// while the app is closed. This tells HCS where to send them (the phone of
/// whoever is signed in) and opens the horse a tapped one is about.
class HorseAlerts {
  HorseAlerts({
    required this.repository,
    required this.auth,
    required this.push,
    required this.open,
  });

  final StableRepository repository;
  final AuthService auth;
  final PhonePush push;

  /// Shows [horse], as [alert] asks, to [member].
  final void Function(HorseAlert alert, Horse horse, Member member) open;

  final _subscriptions = <StreamSubscription<Object?>>[];
  Member? _member;

  /// Who this phone was last registered for, so a change of language,
  /// which is not a new sign-in, does not register it again.
  String? _registeredFor;

  /// Whether HCS has this phone for the member signed in now, and so
  /// notifies it itself, even while the app is closed.
  bool get reachesPhone => _reachesPhone;
  bool _reachesPhone = false;

  /// A tap waiting for someone to be signed in, to open it for them.
  HorseAlert? _pending;
  bool _disposed = false;

  Future<void> start() async {
    _subscriptions
      ..add(
        auth.member.listen((member) {
          _member = member;
          if (member.id != _registeredFor) _register(member);
          _openPending();
        }),
      )
      ..add(
        auth.sessionEnded.listen((_) {
          _member = null;
          _registeredFor = null;
          _reachesPhone = false;
        }),
      )
      ..add(push.tapped.listen(_tapped));
    if (!await push.start() || _disposed) return;
    _subscriptions.add(
      push.tokenRefreshed.listen((token) {
        if (_member != null) unawaited(_send(token));
      }),
    );
    final launch = await push.tappedAtLaunch();
    if (launch != null) _tapped(launch);
  }

  void dispose() {
    _disposed = true;
    for (final subscription in _subscriptions) {
      subscription.cancel();
    }
  }

  Future<void> _register(Member member) async {
    _registeredFor = member.id;
    if (!await push.start()) return;
    final token = await push.signIn();
    if (token == null || _disposed || _member?.id != member.id) return;
    await _send(token);
  }

  Future<void> _send(String token) async {
    try {
      await repository.registerPhone(token, push.platform);
      _reachesPhone = true;
    } catch (error) {
      // Tried again on the next sign-in, or when the token is renewed.
      debugPrint('Phone not registered for notifications: $error');
    }
  }

  void _tapped(HorseAlert alert) {
    _pending = alert;
    _openPending();
  }

  /// Opens the tapped horse once someone is signed in: at once, or when a
  /// remembered session has been picked back up.
  Future<void> _openPending() async {
    final alert = _pending;
    final member = _member;
    if (alert == null || member == null) return;
    _pending = null;
    try {
      final horses = await repository.horses();
      final horse = horses.where((h) => h.id == alert.horseId).firstOrNull;
      // Not theirs any more: the app opens as it would anyway.
      if (horse == null || _disposed || _member?.id != member.id) return;
      open(alert, horse, member);
    } catch (error) {
      debugPrint('Tapped horse not opened: $error');
    }
  }
}
