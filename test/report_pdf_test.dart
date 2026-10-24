import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:intl/intl.dart';
import 'package:pdf/pdf.dart' show PdfPageFormat;

import 'package:hcs_app/l10n/app_localizations.dart';
import 'package:hcs_app/models/app_language.dart';
import 'package:hcs_app/screens/daily_report_screen.dart';
import 'package:hcs_app/services/report_pdf.dart';

import 'fixtures/fixture_folio.dart';
import 'fixtures/fixture_horses.dart';

final _today = DateTime(2026, 10, 8);
final _report = fixtureFolio(_today).first;
final _horse = kFixtureHorses.first;

void main() {
  // As main() does for the app.
  setUpAll(() async {
    for (final language in AppLanguage.values) {
      await initializeDateFormatting(language.code);
    }
    DateFormat.useNativeDigitsByDefaultFor('ar', false);
  });

  group('the PDF of a report', () {
    for (final language in AppLanguage.values) {
      testWidgets('is a PDF with every letter drawn, in ${language.code}', (
        tester,
      ) async {
        final printed = <String>[];
        final bytes = await tester.runAsync(
          () => runZoned(
            () => ReportPdf.build(
              horse: _horse,
              report: _report,
              l: lookupAppLocalizations(language.locale),
              language: language,
              now: _today,
            ),
            zoneSpecification: ZoneSpecification(
              print: (_, _, _, line) => printed.add(line),
            ),
          ),
        );

        expect(ascii.decode(bytes!.sublist(0, 5)), '%PDF-');
        expect(printed.where((line) => line.contains('Unable to find')), []);
        // For looking at by hand: PDF_OUT=<dir> flutter test this file.
        final out = Platform.environment['PDF_OUT'];
        if (out != null) {
          File('$out/report_${language.code}.pdf').writeAsBytesSync(bytes);
        }
      });
    }

    // The print dialog asks for the paper it is set to; pages of another size
    // are cut off at the top by it.
    for (final (name, format) in [
      ('Letter', PdfPageFormat.letter),
      ('A4', PdfPageFormat.a4),
    ]) {
      testWidgets('is set on the paper the print dialog asks for: $name', (
        tester,
      ) async {
        final bytes = await tester.runAsync(
          () => ReportPdf.build(
            horse: _horse,
            report: _report,
            l: lookupAppLocalizations(AppLanguage.english.locale),
            language: AppLanguage.english,
            pageFormat: format,
            now: _today,
          ),
        );

        final boxes = RegExp(
          r'/MediaBox\s*\[\s*0\s+0\s+(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)\s*\]',
        ).allMatches(latin1.decode(bytes!));
        expect(boxes, isNotEmpty);
        for (final box in boxes) {
          expect(double.parse(box.group(1)!), closeTo(format.width, 1));
          expect(double.parse(box.group(2)!), closeTo(format.height, 1));
        }
      });
    }

    test('is named after the horse and the day', () {
      expect(
        ReportPdf.fileName(_horse, _report),
        'HCS Obsidian-Crown 2026-10-08.pdf',
      );
    });
  });

  group('the share button on a report', () {
    final calls = <MethodCall>[];

    setUp(() {
      calls.clear();
      TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
          .setMockMethodCallHandler(const MethodChannel('net.nfet.printing'), (
            call,
          ) async {
            calls.add(call);
            return 1;
          });
    });

    tearDown(
      () => TestDefaultBinaryMessengerBinding
          .instance
          .defaultBinaryMessenger
          .setMockMethodCallHandler(
            const MethodChannel('net.nfet.printing'),
            null,
          ),
    );

    Future<void> pumpReport(WidgetTester tester) async {
      tester.view.physicalSize = const Size(390 * 3, 844 * 3);
      tester.view.devicePixelRatio = 3;
      addTearDown(tester.view.reset);
      await tester.pumpWidget(
        MaterialApp(
          supportedLocales: AppLocalizations.supportedLocales,
          localizationsDelegates: AppLocalizations.localizationsDelegates,
          home: DailyReportScreen(
            horse: _horse,
            report: _report,
            clock: () => _today,
          ),
        ),
      );
      await tester.pumpAndSettle();
    }

    testWidgets('sits at the top of the report and offers the ways out', (
      tester,
    ) async {
      await pumpReport(tester);
      await tester.tap(find.bySemanticsLabel('Share or download'));
      await tester.pumpAndSettle();

      expect(find.text('Share as PDF'), findsOneWidget);
      expect(find.text('Download or print'), findsOneWidget);
      expect(find.text('Obsidian Crown · 8 October'), findsOneWidget);
    });

    testWidgets('hands the PDF to the phone to share', (tester) async {
      await pumpReport(tester);
      await tester.tap(find.bySemanticsLabel('Share or download'));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const ValueKey('report-share-pdf')));
      // The fonts are read and the PDF written for real.
      await tester.runAsync(
        () => Future<void>.delayed(const Duration(seconds: 2)),
      );
      await tester.pumpAndSettle();

      final share = calls.singleWhere((c) => c.method == 'sharePdf');
      final args = share.arguments as Map;
      expect(args['name'], 'HCS Obsidian-Crown 2026-10-08.pdf');
      expect(ascii.decode((args['doc'] as Uint8List).sublist(0, 5)), '%PDF-');
    });
  });
}
