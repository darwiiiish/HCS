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

class SupportMessage {
  const SupportMessage({
    required this.id,
    required this.fromSupport,
    required this.text,
    required this.createdAt,
  });

  factory SupportMessage.fromJson(Map<String, dynamic> json) => SupportMessage(
    id: json['id'] as String,
    fromSupport: json['fromSupport'] as bool,
    text: json['text'] as String,
    createdAt: DateTime.parse(json['createdAt'] as String).toLocal(),
  );

  final String id;

  /// Written by HCS support (or its automatic "we received your message"),
  /// rather than by the member.
  final bool fromSupport;

  final String text;
  final DateTime createdAt;
}
