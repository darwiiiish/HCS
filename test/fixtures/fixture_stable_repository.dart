import 'dart:async';

import 'package:hcs_app/data/stable_repository.dart';
import 'package:hcs_app/data/stable_update.dart';
import 'package:hcs_app/models/camera_stream.dart';
import 'package:hcs_app/models/club_conversation.dart';
import 'package:hcs_app/models/horse.dart';
import 'package:hcs_app/models/horse_day.dart';
import 'package:hcs_app/models/horse_report.dart';

import 'fixture_folio.dart';
import 'fixture_horse_day.dart';
import 'fixture_horses.dart';

/// A stable that answers at once from the fixtures: [roster] (by default
/// [kFixtureHorses]), and the same day and folio for every horse. Tests
/// change [horses] and [push] updates to act as the club.
class FixtureStableRepository implements StableRepository {
  FixtureStableRepository({
    this.roster = kFixtureHorses,
    DateTime Function()? today,
  }) : _today = today ?? DateTime.now;

  /// The member's horses; change it as an admin at the club would, then
  /// [push] [HorsesChanged].
  List<Horse> roster;
  final DateTime Function() _today;
  final _updates = StreamController<StableUpdate>.broadcast();

  /// How many times each kind of read was made, for tests of refetching.
  int horseReads = 0;
  int dayReads = 0;
  int folioReads = 0;
  int cameraReads = 0;

  /// Acts as the club pushing [update].
  void push(StableUpdate update) => _updates.add(update);

  @override
  Future<Uri> recordingFor(Horse horse, String clip) async =>
      Uri.parse('https://example.test/recordings/$clip');

  @override
  Future<List<Horse>> horses() async {
    horseReads++;
    return roster;
  }

  @override
  Future<HorseDay> dayFor(Horse horse) async {
    dayReads++;
    return kFixtureHorseDay;
  }

  /// The stall cameras, none by default: tests have no relay to play from.
  List<CameraStream> cameras = const [];

  @override
  Future<List<CameraStream>> camerasFor(Horse horse) async {
    cameraReads++;
    return cameras;
  }

  @override
  Future<List<DailyReport>> folioFor(Horse horse) async {
    folioReads++;
    return fixtureFolio(_today());
  }

  /// The member's conversations with the club, newest first; tests add the
  /// club's answers with [answer].
  final List<ClubConversation> inbox = [];

  @override
  Future<List<ClubConversation>> conversations() async => [
    for (final c in inbox)
      ClubConversation(
        id: c.id,
        subject: c.subject,
        closed: c.closed,
        unread: c.unread,
        lastMessageAt: c.lastMessageAt,
        preview: c.preview,
      ),
  ];

  @override
  Future<ClubConversation> conversation(String id) async {
    final index = inbox.indexWhere((c) => c.id == id);
    final wasUnread = inbox[index].unread;
    final read = _with(inbox[index], unread: false);
    inbox[index] = read;
    // As the API does, so lists of conversations catch up.
    if (wasUnread) push(const MessagesChanged());
    return read;
  }

  @override
  Future<ClubConversation> startConversation({
    required String subject,
    required String message,
  }) async {
    final started = ClubConversation(
      id: 'conversation-${inbox.length + 1}',
      subject: subject,
      closed: false,
      unread: false,
      lastMessageAt: _today(),
      preview: message,
      messages: [
        ClubMessage(
          id: 'm-1',
          fromClub: false,
          text: message,
          createdAt: _today(),
        ),
      ],
    );
    inbox.insert(0, started);
    return started;
  }

  @override
  Future<ClubConversation> reply(String id, String message) async =>
      _add(id, fromClub: false, text: message);

  /// Acts as the club office answering conversation [id].
  void answer(String id, String text) {
    _add(id, fromClub: true, text: text);
    push(const MessagesChanged());
  }

  ClubConversation _add(
    String id, {
    required bool fromClub,
    required String text,
  }) {
    final index = inbox.indexWhere((c) => c.id == id);
    final c = inbox[index];
    final message = ClubMessage(
      id: 'm-${c.messages.length + 1}',
      fromClub: fromClub,
      text: text,
      createdAt: _today(),
    );
    final updated = _with(
      c,
      unread: fromClub,
      preview: text,
      messages: [...c.messages, message],
    );
    inbox[index] = updated;
    return updated;
  }

  ClubConversation _with(
    ClubConversation c, {
    bool? unread,
    String? preview,
    List<ClubMessage>? messages,
  }) => ClubConversation(
    id: c.id,
    subject: c.subject,
    closed: false,
    unread: unread ?? c.unread,
    lastMessageAt: _today(),
    preview: preview ?? c.preview,
    messages: messages ?? c.messages,
  );

  @override
  Stream<StableUpdate> get updates => _updates.stream;
}
