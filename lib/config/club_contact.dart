/// How members reach the club office, set per club at build time:
///
/// ```
/// --dart-define=CLUB_PHONE=+201001234567
/// --dart-define=CLUB_EMAIL=office@club.example
/// --dart-define=PRIVACY_POLICY_URL=https://club.example/privacy
/// ```
///
/// Each is optional. Whatever is not given is left out of the app, and the
/// contact sheet falls back to telling the member to ask at the office.
abstract final class ClubContact {
  static const String phone = String.fromEnvironment('CLUB_PHONE');
  static const String email = String.fromEnvironment('CLUB_EMAIL');
  static const String privacyPolicy = String.fromEnvironment(
    'PRIVACY_POLICY_URL',
  );

  static Uri? get phoneUri =>
      phone.isEmpty ? null : Uri(scheme: 'tel', path: phone);

  static Uri? emailUri({String? subject}) => email.isEmpty
      ? null
      : Uri(
          scheme: 'mailto',
          path: email,
          query: subject == null
              ? null
              : 'subject=${Uri.encodeComponent(subject)}',
        );

  static Uri? get privacyPolicyUri =>
      privacyPolicy.isEmpty ? null : Uri.tryParse(privacyPolicy);
}
