import '../models/app_language.dart';

/// How members reach HCS, set at build time:
///
/// ```
/// --dart-define=HCS_PHONE=+201001234567
/// --dart-define=HCS_EMAIL=office@hcs.example
/// --dart-define=PRIVACY_POLICY_URL=https://hcs.example/privacy
/// ```
///
/// The phone is optional: if it is not given it is left out of the app. The
/// email is HCS's own address, the same one the landing page writes to, unless
/// a build names another. The privacy policy is HCS's page on its website
/// (English and Arabic) in every build: both stores want it one tap from the
/// menu, so it must not depend on how the app was built; a build may name
/// another address.

abstract final class HcsContact {
  /// Where the landing page, and so the privacy policy, lives.
  static const String site = 'https://horsecaresolutions.com';

  static const String phone = String.fromEnvironment('HCS_PHONE');
  static const String email = String.fromEnvironment(
    'HCS_EMAIL',
    defaultValue: 'HCS@horsecaresolutions.com',
  );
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

  /// The privacy policy, in the language the app is in (the website has it in
  /// English and Arabic; Hebrew readers get the English one).
  static Uri privacyPolicyFor(AppLanguage language) {
    final named = privacyPolicy.isEmpty ? null : Uri.tryParse(privacyPolicy);
    if (named != null) return named;
    final page = language == AppLanguage.arabic ? 'ar' : 'en';
    return Uri.parse('$site/$page/privacy');
  }
}
