import 'app_language.dart';

/// The member signed in to the stable, as HCS's API knows them.
class Member {
  const Member({
    required this.id,
    required this.email,
    this.fullName = '',
    this.role = MemberRole.member,
    this.plan = MembershipPlan.caring,
    this.languages = const [AppLanguage.english],
    this.language = AppLanguage.english,
  });

  factory Member.fromJson(Map<String, dynamic> json) {
    final languages = [
      for (final code in (json['languages'] as List<dynamic>? ?? const []))
        ?AppLanguage.fromCode(code as String?),
    ];
    return Member(
      id: json['id'] as String,
      email: json['email'] as String,
      fullName: json['fullName'] as String? ?? '',
      role: json['role'] == 'admin' ? MemberRole.admin : MemberRole.member,
      plan: MembershipPlan.fromApi(json['plan'] as String?),
      languages: languages.isEmpty ? const [AppLanguage.english] : languages,
      language:
          AppLanguage.fromCode(json['language'] as String?) ??
          AppLanguage.english,
    );
  }

  /// Nobody, for screens opened without signing in (widget tests, previews).
  static const guest = Member(id: '', email: '');

  final String id;
  final String email;

  /// The name HCS has on file; may be empty.
  final String fullName;

  final MemberRole role;

  /// The plan HCS has put the member on; an admin changes it.
  final MembershipPlan plan;

  /// The languages HCS lets this member use the app in; never empty.
  final List<AppLanguage> languages;

  /// The one of [languages] the member last picked.
  final AppLanguage language;

  /// A name to greet the member by: the one on file, or else the part of
  /// their email before the `@`, split on `.`, `_` and `-` and title-cased;
  /// empty when there is neither, for the screen to say "Member" in its own
  /// language.
  String get displayName {
    if (fullName.trim().isNotEmpty) return fullName.trim();
    final at = email.indexOf('@');
    if (at <= 0) return '';
    final words = email
        .substring(0, at)
        .split(RegExp(r'[._\-]+'))
        .where((word) => word.isNotEmpty)
        .map((word) => word[0].toUpperCase() + word.substring(1).toLowerCase());
    return words.join(' ');
  }

  /// Up to two letters for the avatar; empty without a [displayName].
  String get initials {
    final words = displayName.split(' ').where((w) => w.isNotEmpty);
    return words.take(2).map((word) => word[0]).join().toUpperCase();
  }

  /// This member as they now are, after picking [language].
  Member withLanguage(AppLanguage language) => Member(
    id: id,
    email: email,
    fullName: fullName,
    role: role,
    plan: plan,
    languages: languages,
    language: language,
  );
}

enum MemberRole { member, admin }

/// What the member has signed up for with HCS.
enum MembershipPlan {
  caring,
  diagnosing;

  /// The plan the API names; the Caring Plan for one it does not know, or
  /// from an older API that names none.
  static MembershipPlan fromApi(String? name) =>
      name == 'diagnosing' ? diagnosing : caring;
}
