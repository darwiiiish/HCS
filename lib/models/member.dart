/// The member signed in to the stable: whoever got past the portal, known
/// for now only by what they typed into it — an email or a membership ID.
class Member {
  const Member({required this.login});

  /// A member with nothing typed in, for screens opened without the portal
  /// (widget tests, previews).
  static const guest = Member(login: '');

  /// The email or membership ID entered on the login screen.
  final String login;

  /// A name to greet the member by: the part of an email before the `@`,
  /// split on `.`, `_` and `-` and title-cased; "Member" for a bare ID.
  String get displayName {
    final at = login.indexOf('@');
    if (at <= 0) return 'Member';
    final words = login
        .substring(0, at)
        .split(RegExp(r'[._\-]+'))
        .where((word) => word.isNotEmpty)
        .map((word) => word[0].toUpperCase() + word.substring(1).toLowerCase());
    final name = words.join(' ');
    return name.isEmpty ? 'Member' : name;
  }

  /// Up to two letters for the avatar.
  String get initials {
    final words = displayName.split(' ');
    return words.take(2).map((word) => word[0]).join().toUpperCase();
  }
}
