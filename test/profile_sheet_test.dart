import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hcs_app/l10n/app_localizations.dart';
import 'package:hcs_app/models/member.dart';
import 'package:hcs_app/widgets/member_drawer.dart';
import 'package:package_info_plus/package_info_plus.dart';

const _name = 'Abdelrahman Mamdouh Abdelrahman Mamdouh';
const _email = 'abdelrahmandarwish27.with.a.very.long.address@gmail.com';

Future<void> _openProfile(WidgetTester tester, Size size) async {
  tester.view
    ..devicePixelRatio = 2
    ..physicalSize = size * 2;
  addTearDown(tester.view.reset);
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
          member: Member(id: 'm', email: _email, fullName: _name),
        ),
        body: const SizedBox.expand(),
      ),
    ),
  );
  scaffold.currentState!.openDrawer();
  await tester.pumpAndSettle();
  await tester.tap(find.text('Profile'));
  await tester.pumpAndSettle();
}

void main() {
  for (final size in const [Size(360, 780), Size(320, 568)]) {
    testWidgets('the profile shows the whole name and email, on ${size.width}', (
      tester,
    ) async {
      await _openProfile(tester, size);

      // The name appears twice (under the picture and in the row), both whole.
      expect(find.text(_name), findsNWidgets(2));
      final email = find.text(_email);
      expect(email, findsOneWidget);
      final paragraph = tester.renderObject<RenderParagraph>(email);
      expect(paragraph.didExceedMaxLines, isFalse);
      expect(paragraph.maxLines, isNull);
      expect(tester.takeException(), isNull);
    });
  }
}
