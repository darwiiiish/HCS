import 'package:flutter/foundation.dart';

import '../../data/stable_repository.dart';
import '../../models/support_chat.dart';

/// A message the member sent that the API has not taken yet.
class OutgoingMessage {
  OutgoingMessage({
    required this.text,
    required this.replyTo,
    required this.queuedAt,
    required this.known,
    this.file,
  });

  /// What was written; under [file], when there is one, perhaps nothing.
  final String text;

  /// The photo or video sent with it.
  final SupportFile? file;
  final SupportQuote? replyTo;
  final DateTime queuedAt;

  /// How many messages the chat had when it was sent: one like it after
  /// those is this one, arrived by another way.
  final int known;

  /// It could not be sent; the member can try again or drop it.
  bool failed = false;
}

/// What the member wrote to HCS support and the API has not taken yet, in
/// order. They go one at a time, so they arrive in the order they were
/// written; one that cannot be sent is kept, marked [OutgoingMessage.failed],
/// until the member retries or drops it.
class SupportOutbox extends ChangeNotifier {
  SupportOutbox({required this.repository, required this.onDelivered});

  final StableRepository repository;

  /// Told the chat as the API has it, once a message has been taken.
  final void Function(SupportChat chat) onDelivered;

  final _messages = <OutgoingMessage>[];
  Future<void> _sending = Future.value();
  bool _disposed = false;

  /// What is still on its way (or failed), oldest first.
  List<OutgoingMessage> get messages => List.unmodifiable(_messages);

  /// Queues [message] to be sent after the ones before it.
  void send(OutgoingMessage message) {
    _messages.add(message);
    notifyListeners();
    _queue(message);
  }

  /// Sends a failed [message] again.
  void retry(OutgoingMessage message) {
    message.failed = false;
    notifyListeners();
    _queue(message);
  }

  /// Gives up on [message].
  void drop(OutgoingMessage message) {
    _messages.remove(message);
    notifyListeners();
  }

  void _queue(OutgoingMessage message) {
    _sending = _sending.then((_) => _deliver(message));
  }

  Future<void> _deliver(OutgoingMessage message) async {
    try {
      final file = message.file;
      final chat = file == null
          ? await repository.writeToSupport(
              message.text,
              replyToId: message.replyTo?.id,
            )
          : await repository.sendFileToSupport(
              file,
              message: message.text,
              replyToId: message.replyTo?.id,
            );
      if (_disposed) return;
      onDelivered(chat);
      _messages.remove(message);
      notifyListeners();
    } catch (_) {
      if (_disposed) return;
      message.failed = true;
      notifyListeners();
    }
  }

  @override
  void dispose() {
    _disposed = true;
    super.dispose();
  }
}
