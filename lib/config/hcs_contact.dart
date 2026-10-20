/// How members reach HCS, set at build time:
///
/// ```
/// --dart-define=HCS_PHONE=+201001234567
/// --dart-define=HCS_EMAIL=office@hcs.example
/// --dart-define=PRIVACY_POLICY_URL=https://hcs.example/privacy
/// ```
///
/// Each is optional. Whatever is not given is left out of the app, and the
/// contact sheet falls back to telling the member to ask at the office.
abstract final class HcsContact {
  static const String phone = String.fromEnvironment('HCS_PHONE');
  static const String email = String.fromEnvironment('HCS_EMAIL');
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
