/// One of the member's conversations with the club office, started from the
/// app. The club answers from its admin website; each answer also reaches
/// the member by email.
class ClubConversation {
  const ClubConversation({
    required this.id,
    required this.subject,
    required this.closed,
    required this.unread,
    required this.lastMessageAt,
    required this.preview,
    this.messages = const [],
  });

  factory ClubConversation.fromJson(Map<String, dynamic> json) =>
      ClubConversation(
        id: json['id'] as String,
        subject: json['subject'] as String,
        closed: json['status'] == 'closed',
        unread: json['unread'] as bool? ?? false,
        lastMessageAt: DateTime.parse(json['lastMessageAt'] as String)
            .toLocal(),
        preview: json['preview'] as String? ?? '',
        messages: [
          for (final m in (json['messages'] as List<dynamic>? ?? const []))
            ClubMessage.fromJson(m as Map<String, dynamic>),
        ],
      );

  final String id;
  final String subject;

  /// The club has marked it dealt with; writing again opens it again.
  final bool closed;

  /// The club has answered since the member last opened it.
  final bool unread;

  final DateTime lastMessageAt;

  /// The start of the latest message.
  final String preview;

  /// Oldest first. Empty in a list of conversations: open one to read them.
  final List<ClubMessage> messages;
}

class ClubMessage {
  const ClubMessage({
    required this.id,
    required this.fromClub,
    required this.text,
    required this.createdAt,
  });

  factory ClubMessage.fromJson(Map<String, dynamic> json) => ClubMessage(
    id: json['id'] as String,
    fromClub: json['fromClub'] as bool,
    text: json['text'] as String,
    createdAt: DateTime.parse(json['createdAt'] as String).toLocal(),
  );

  final String id;

  /// Written by the club office, rather than by the member.
  final bool fromClub;

  final String text;
  final DateTime createdAt;
}
