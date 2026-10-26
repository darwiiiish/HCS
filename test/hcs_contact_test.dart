import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hcs_app/config/hcs_contact.dart';
import 'package:hcs_app/models/app_language.dart';
import 'package:hcs_app/models/member.dart';
import 'package:hcs_app/widgets/member_drawer.dart';
import 'package:hcs_app/l10n/app_localizations.dart';
import 'package:package_info_plus/package_info_plus.dart';

void main() {
  test('the privacy policy is HCS\'s page, in the language the app is in', () {
    expect(
      HcsContact.privacyPolicyFor(AppLanguage.english).toString(),
      'https://horsecaresolutions.com/en/privacy',
    );
    expect(
      HcsContact.privacyPolicyFor(AppLanguage.arabic).toString(),
      'https://horsecaresolutions.com/ar/privacy',
    );
    // The site has no Hebrew page yet.
    expect(
      HcsContact.privacyPolicyFor(AppLanguage.hebrew).toString(),
      'https://horsecaresolutions.com/en/privacy',
    );
  });

  testWidgets('the menu always has the privacy policy, in any build', (
    tester,
  ) async {
    PackageInfo.setMockInitialValues(
      appName: 'HCS',
      packageName: 'hcs',
      version: '1.0.0',
      buildNumber: '1',
      buildSignature: '',
    );
    final scaffold = GlobalKey<ScaffoldState>();
    await tester.pumpWidget(
      MaterialApp(
        localizationsDelegates: AppLocalizations.localizationsDelegates,
        supportedLocales: AppLocalizations.supportedLocales,
        home: Scaffold(
          key: scaffold,
          drawer: const MemberDrawer(
            member: Member(id: 'member-1', email: 'alice@hcs.test'),
          ),
          body: const SizedBox.expand(),
        ),
      ),
    );
    scaffold.currentState!.openDrawer();
    await tester.pumpAndSettle();

    expect(find.text('Privacy policy'), findsOneWidget);
  });
}
