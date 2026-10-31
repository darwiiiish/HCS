import 'dart:async';

import 'package:hcs_app/data/stable_repository.dart';
import 'package:hcs_app/data/stable_update.dart';
import 'package:hcs_app/models/camera_stream.dart';
import 'package:hcs_app/models/horse.dart';
import 'package:hcs_app/models/horse_day.dart';
import 'package:hcs_app/models/horse_report.dart';
import 'package:hcs_app/models/support_chat.dart';
import 'package:hcs_app/models/vital_guide.dart';

import 'fixture_folio.dart';
import 'fixture_horse_day.dart';
import 'fixture_horses.dart';

/// A stable that answers at once from the fixtures: [roster] (by default
/// [kFixtureHorses]), and the same day and folio for every horse. Tests
/// change [horses] and [push] updates to act as HCS.
class FixtureStableRepository implements StableRepository {
  FixtureStableRepository({
    this.roster = kFixtureHorses,
    DateTime Function()? today,
    this.latency = Duration.zero,
  }) : _today = today ?? DateTime.now;

  /// How long a horse's day and its folio take to arrive, as over a real
  /// network; none by default.
  final Duration latency;

  /// The member's horses; change it as an admin at HCS would, then
  /// [push] [HorsesChanged].
  List<Horse> roster;
  final DateTime Function() _today;
  final _updates = StreamController<StableUpdate>.broadcast();

  /// How many times each kind of read was made, for tests of refetching.
  int horseReads = 0;
  int dayReads = 0;
  int folioReads = 0;
  int cameraReads = 0;

  /// Acts as HCS pushing [update].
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
    if (latency > Duration.zero) await Future<void>.delayed(latency);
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
    if (latency > Duration.zero) await Future<void>.delayed(latency);
    return fixtureFolio(_today());
  }

  /// The member's chat with HCS support, oldest first; tests answer as
  /// support with [answer].
  final List<SupportMessage> support = [];

  /// How often the member's typing was passed on to support.
  int typingPings = 0;

  /// Whether a conversation is open, so the next message joins it rather
  /// than being answered automatically, as the API does.
  bool _supportOpen = false;

  /// How much of [support] the member has read: all of it when they last
  /// opened the chat, as the API counts.
  int _supportRead = 0;

  @override
  Future<SupportChat> supportChat() async {
    _supportRead = support.length;
    return SupportChat(messages: List.of(support));
  }

  @override
  Future<SupportUnread> supportUnread() async {
    final unread = support
        .skip(_supportRead)
        .where((m) => m.fromSupport)
        .toList();
    return SupportUnread(
      count: unread.length,
      latestId: unread.lastOrNull?.id,
      latestText: unread.lastOrNull?.text,
    );
  }

  /// Set to make the next write to support fail, as with no signal.
  bool failNextWrite = false;

  @override
  Future<SupportChat> writeToSupport(
    String message, {
    String? replyToId,
  }) async {
    if (failNextWrite) {
      failNextWrite = false;
      throw Exception('offline');
    }
    _addSupport(fromSupport: false, text: message, replyToId: replyToId);
    if (!_supportOpen) {
      _supportOpen = true;
      _addSupport(fromSupport: true, text: supportReceivedText);
    }
    return supportChat();
  }

  /// The photos and videos sent to support, in order.
  final sentFiles = <SupportFile>[];

  @override
  Future<SupportChat> sendFileToSupport(
    SupportFile file, {
    String message = '',
    String? replyToId,
  }) async {
    if (failNextWrite) {
      failNextWrite = false;
      throw Exception('offline');
    }
    sentFiles.add(file);
    _addSupport(
      fromSupport: false,
      text: message,
      replyToId: replyToId,
      attachments: [
        SupportAttachment(
          kind: file.kind,
          contentType: file.kind == AttachmentKind.video
              ? 'video/mp4'
              : 'image/jpeg',
          size: file.size,
          url: '/support-files/fixture-${sentFiles.length}?exp=0&sig=x',
        ),
      ],
    );
    if (!_supportOpen) {
      _supportOpen = true;
      _addSupport(fromSupport: true, text: supportReceivedText);
    }
    return supportChat();
  }

  @override
  Future<SupportChat> reactInSupport(String messageId, String? emoji) async {
    _updateSupport(messageId, (m) => m.copyWith(memberReaction: () => emoji));
    return supportChat();
  }

  @override
  Future<void> typingToSupport() async => typingPings++;

  /// The four vitals as HCS has them; tests change them with
  /// [changeVitals].
  List<VitalGuide> guides = const [];

  @override
  Future<List<VitalGuide>> vitalGuides() async => guides;

  /// Acts as an admin saving the vitals' goals or sources.
  void changeVitals(List<VitalGuide> next) {
    guides = next;
    push(const VitalsChanged());
  }

  /// The phones registered for notifications, token → platform.
  final phones = <String, String>{};

  @override
  Future<void> registerPhone(String token, String platform) async =>
      phones[token] = platform;

  /// The API's automatic answer to the first message of a conversation.
  static const supportReceivedText =
      'We have received your message and will respond as soon as possible.';

  /// Acts as HCS support answering in the chat, perhaps a particular
  /// message.
  void answer(String text, {String? replyToId}) {
    _addSupport(fromSupport: true, text: text, replyToId: replyToId);
    push(const MessagesChanged());
  }

  /// Acts as support's Inbox loading the chat (two ticks), or opening it
  /// (two blue ticks).
  void receiptAll(ReceiptStatus status) {
    for (final m in List.of(support)) {
      if (!m.fromSupport) {
        _updateSupport(m.id, (m) => m.copyWith(status: status));
      }
    }
    push(const MessagesChanged());
  }

  /// Acts as support putting [emoji] on the message [id].
  void supportReacts(String id, String? emoji) {
    _updateSupport(id, (m) => m.copyWith(supportReaction: () => emoji));
    push(const MessagesChanged());
  }

  void _updateSupport(
    String id,
    SupportMessage Function(SupportMessage) change,
  ) {
    final index = support.indexWhere((m) => m.id == id);
    support[index] = change(support[index]);
  }

  void _addSupport({
    required bool fromSupport,
    required String text,
    String? replyToId,
    List<SupportAttachment> attachments = const [],
  }) {
    final quoted = replyToId == null
        ? null
        : support.firstWhere((m) => m.id == replyToId);
    support.add(
      SupportMessage(
        id: 'm-${support.length + 1}',
        fromSupport: fromSupport,
        text: text,
        createdAt: _today(),
        status: fromSupport ? null : ReceiptStatus.sent,
        replyTo: quoted == null ? null : SupportQuote.of(quoted),
        attachments: attachments,
      ),
    );
  }

  @override
  Stream<StableUpdate> get updates => _updates.stream;
}
