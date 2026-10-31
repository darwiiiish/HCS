import 'dart:typed_data';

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

/// Whether an attachment is a photo or a video.
enum AttachmentKind {
  image,
  video;

  static AttachmentKind? parse(Object? value) => switch (value) {
    'image' => image,
    'video' => video,
    _ => null,
  };
}

/// A photo or a video the member sent with a message.
class SupportAttachment {
  const SupportAttachment({
    required this.kind,
    required this.contentType,
    required this.size,
    required this.url,
  });

  /// Null for a kind this app does not know.
  static SupportAttachment? fromJson(Map<String, dynamic> json) {
    final kind = AttachmentKind.parse(json['kind']);
    if (kind == null) return null;
    return SupportAttachment(
      kind: kind,
      contentType: json['contentType'] as String,
      size: json['size'] as int,
      url: json['url'] as String,
    );
  }

  final AttachmentKind kind;
  final String contentType;

  /// In bytes.
  final int size;

  /// Where it is, relative to the API: a signed link that needs no sign-in.
  final String url;
}

/// The most a photo or video sent to support may weigh: 5 MB, as the API
/// takes.
const maxSupportFileBytes = 5 * 1024 * 1024;

/// A photo or video the member picked to send support, as it is on the
/// phone.
class SupportFile {
  const SupportFile({
    required this.bytes,
    required this.name,
    required this.kind,
  });

  final Uint8List bytes;
  final String name;
  final AttachmentKind kind;

  int get size => bytes.length;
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
    this.attachments = const [],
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
      // An API from before photos and videos says nothing.
      attachments: [
        for (final a in json['attachments'] as List<dynamic>? ?? const [])
          ?SupportAttachment.fromJson(a as Map<String, dynamic>),
      ],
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

  /// The photos and videos sent with it; [text] is then what was written
  /// under them, perhaps nothing.
  final List<SupportAttachment> attachments;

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
    attachments: attachments,
  );
}

/// The start of a message being answered, shown above the answer.
class SupportQuote {
  const SupportQuote({
    required this.id,
    required this.fromSupport,
    required this.text,
    this.attachment,
  });

  factory SupportQuote.fromJson(Map<String, dynamic> json) => SupportQuote(
    id: json['id'] as String,
    fromSupport: json['fromSupport'] as bool,
    text: json['text'] as String,
    attachment: AttachmentKind.parse(json['attachment']),
  );

  /// What the member is answering, from one of the chat's messages.
  factory SupportQuote.of(SupportMessage message) => SupportQuote(
    id: message.id,
    fromSupport: message.fromSupport,
    text: message.text,
    attachment: message.attachments.firstOrNull?.kind,
  );

  final String id;
  final bool fromSupport;
  final String text;

  /// What the message carries: a photo or a video, named in the quote when
  /// it has no words.
  final AttachmentKind? attachment;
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
