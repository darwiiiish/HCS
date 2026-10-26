import '../models/app_language.dart';

/// Where HCS's privacy policy is. It is HCS's page on its website (English
/// and Arabic) in every build: both stores want it one tap from the menu, so
/// it must not depend on how the app was built. A build may name another
/// address:
///
/// ```
/// --dart-define=PRIVACY_POLICY_URL=https://hcs.example/privacy
/// ```
abstract final class HcsContact {
  /// Where the landing page, and so the privacy policy, lives.
  static const String site = 'https://horsecaresolutions.com';

  static const String privacyPolicy = String.fromEnvironment(
    'PRIVACY_POLICY_URL',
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
