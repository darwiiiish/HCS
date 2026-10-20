/// The member's chat with HCS support: what they wrote from the app and the
/// team's answers, oldest first. Support answers from the admin website, and
/// everything stays in the app; nothing is emailed.
class SupportChat {
  const SupportChat({required this.messages});

  factory SupportChat.fromJson(Map<String, dynamic> json) => SupportChat(
    messages: [
      for (final m in json['messages'] as List<dynamic>)
        SupportMessage.fromJson(m as Map<String, dynamic>),
    ],
  );

  final List<SupportMessage> messages;
}

/// How far one of the member's own messages has got, as WhatsApp ticks it.
enum ReceiptStatus {
  /// On HCS's server: one tick.
  sent,

  /// Loaded by support's Inbox: two ticks.
  delivered,

  /// Opened by someone at support: two blue ticks.
  seen;

  static ReceiptStatus? parse(Object? value) => switch (value) {
    'sent' => sent,
    'delivered' => delivered,
    'seen' => seen,
    _ => null,
  };
}

class SupportMessage {
  const SupportMessage({
    required this.id,
    required this.fromSupport,
    required this.text,
    required this.createdAt,
    this.status,
    this.replyTo,
    this.memberReaction,
    this.supportReaction,
  });

  factory SupportMessage.fromJson(Map<String, dynamic> json) {
    final reactions = json['reactions'] as Map<String, dynamic>?;
    final fromSupport = json['fromSupport'] as bool;
    return SupportMessage(
      id: json['id'] as String,
      fromSupport: fromSupport,
      text: json['text'] as String,
      createdAt: DateTime.parse(json['createdAt'] as String).toLocal(),
      // An API from before receipts says nothing: it is at least on the
      // server.
      status: fromSupport
          ? null
          : ReceiptStatus.parse(json['status']) ?? ReceiptStatus.sent,
      replyTo: switch (json['replyTo']) {
        final Map<String, dynamic> quote => SupportQuote.fromJson(quote),
        _ => null,
      },
      memberReaction: reactions?['member'] as String?,
      supportReaction: reactions?['support'] as String?,
    );
  }

  final String id;

  /// Written by HCS support (or its automatic "we received your message"),
  /// rather than by the member.
  final bool fromSupport;

  final String text;
  final DateTime createdAt;

  /// The member's own messages only: how far each has got. Null on
  /// support's.
  final ReceiptStatus? status;

  /// The earlier message this one answers.
  final SupportQuote? replyTo;

  /// The emoji the member put on it, and the one support did.
  final String? memberReaction;
  final String? supportReaction;

  SupportMessage copyWith({
    ReceiptStatus? status,
    String? Function()? memberReaction,
    String? Function()? supportReaction,
  }) => SupportMessage(
    id: id,
    fromSupport: fromSupport,
    text: text,
    createdAt: createdAt,
    status: status ?? this.status,
    replyTo: replyTo,
    memberReaction: memberReaction != null
        ? memberReaction()
        : this.memberReaction,
    supportReaction: supportReaction != null
        ? supportReaction()
        : this.supportReaction,
  );
}

/// The start of a message being answered, shown above the answer.
class SupportQuote {
  const SupportQuote({
    required this.id,
    required this.fromSupport,
    required this.text,
  });

  factory SupportQuote.fromJson(Map<String, dynamic> json) => SupportQuote(
    id: json['id'] as String,
    fromSupport: json['fromSupport'] as bool,
    text: json['text'] as String,
  );

  /// What the member is answering, from one of the chat's messages.
  factory SupportQuote.of(SupportMessage message) => SupportQuote(
    id: message.id,
    fromSupport: message.fromSupport,
    text: message.text,
  );

  final String id;
  final bool fromSupport;
  final String text;
}

/// Support's answers the member has not read: how many, for the red
/// counters, and the newest, for the phone's notification.
class SupportUnread {
  const SupportUnread({required this.count, this.latestId, this.latestText});

  factory SupportUnread.fromJson(Map<String, dynamic> json) {
    final latest = json['latest'] as Map<String, dynamic>?;
    return SupportUnread(
      count: json['count'] as int,
      latestId: latest?['id'] as String?,
      latestText: latest?['text'] as String?,
    );
  }

  static const none = SupportUnread(count: 0);

  final int count;
  final String? latestId;
  final String? latestText;
}

/// The emoji a message can take, in the order the picker shows them. The
/// API accepts these and no others.
const supportReactions = ['👍', '❤️', '😂', '😮', '😢', '🙏'];
