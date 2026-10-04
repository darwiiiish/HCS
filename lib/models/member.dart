/// The member signed in to the stable, as the club's API knows them.
class Member {
  const Member({
    required this.id,
    required this.email,
    this.fullName = '',
    this.role = MemberRole.member,
  });

  factory Member.fromJson(Map<String, dynamic> json) => Member(
    id: json['id'] as String,
    email: json['email'] as String,
    fullName: json['fullName'] as String? ?? '',
    role: json['role'] == 'admin' ? MemberRole.admin : MemberRole.member,
  );

  /// Nobody, for screens opened without signing in (widget tests, previews).
  static const guest = Member(id: '', email: '');

  final String id;
  final String email;

  /// The name the club has on file; may be empty.
  final String fullName;

  final MemberRole role;

  /// A name to greet the member by: the one on file, or else the part of
  /// their email before the `@`, split on `.`, `_` and `-` and title-cased;
  /// "Member" when there is neither.
  String get displayName {
    if (fullName.trim().isNotEmpty) return fullName.trim();
    final at = email.indexOf('@');
    if (at <= 0) return 'Member';
    final words = email
        .substring(0, at)
        .split(RegExp(r'[._\-]+'))
        .where((word) => word.isNotEmpty)
        .map((word) => word[0].toUpperCase() + word.substring(1).toLowerCase());
    final name = words.join(' ');
    return name.isEmpty ? 'Member' : name;
  }

  /// Up to two letters for the avatar.
  String get initials {
    final words = displayName.split(' ').where((w) => w.isNotEmpty);
    return words.take(2).map((word) => word[0]).join().toUpperCase();
  }
}

enum MemberRole {
  member('Private member'),
  admin('Club admin');

  const MemberRole(this.label);

  /// What the profile says the member is.
  final String label;
}
