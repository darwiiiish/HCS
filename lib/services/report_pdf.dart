import 'dart:typed_data';

import 'package:flutter/services.dart' show rootBundle;
import 'package:intl/intl.dart';
import 'package:pdf/pdf.dart';
import 'package:pdf/widgets.dart' as pw;

import '../l10n/labels.dart';
import '../models/app_language.dart';
import '../models/horse.dart';
import '../data/video_links.dart';
import '../models/horse_report.dart';
import '../utils/formatters.dart';

/// A day's report as a PDF (A4 unless asked otherwise), to share, keep or print: the horse, the day,
/// its vitality and what it was like, the four pillars and the highlights,
/// in the words and the figures the report screen shows, in the app's
/// language and, for Arabic and Hebrew, right to left.
///
/// Set on paper, so in ink on white whatever the app's theme.
abstract final class ReportPdf {
  /// What the file is called: `HCS Obsidian-Crown 2026-10-08.pdf`.
  static String fileName(Horse horse, DailyReport report) {
    final name = horse.name
        .trim()
        .replaceAll(RegExp(r'[^\p{L}\p{N}]+', unicode: true), '-')
        .replaceAll(RegExp(r'^-+|-+$'), '');
    final day = DateFormat('yyyy-MM-dd').format(report.date);
    return 'HCS ${name.isEmpty ? 'report' : name} $day.pdf';
  }

  /// The PDF of [report] on [horse], in [l]'s words for [language], stamped
  /// as prepared at [now], on pages of [pageFormat]. The phone's print
  /// dialog asks for the paper it is set to (Letter on many phones), and a
  /// page of another size is cut off at the top by it, so what is printed or
  /// saved from there is built to that size.
  static Future<Uint8List> build({
    required Horse horse,
    required DailyReport report,
    required AppLocalizations l,
    required AppLanguage language,
    PdfPageFormat pageFormat = PdfPageFormat.a4,
    DateTime? now,
  }) async {
    final fonts = (await (_fonts ??= _Fonts.load())).forLanguage(language);
    final locale = language.code;
    final rtl = language.isRightToLeft;
    // Small caps are tracked out in Latin only: it pulls Arabic's joined
    // letters apart, and Hebrew has no capitals to set apart.
    final spaced = !language.joinsLetters && !rtl;
    double track(double spacing) => spaced ? spacing : 0;

    final doc = pw.Document(
      title: '${horse.name} · ${dayMonth(report.date, locale)}',
      author: 'HCS',
      creator: 'HCS',
      theme: pw.ThemeData.withFont(
        base: fonts.sans,
        bold: fonts.sansBold,
        fontFallback: fonts.fallback,
      ),
    );

    pw.TextStyle serif(double size, {PdfColor color = _ink}) => pw.TextStyle(
      font: fonts.serif,
      fontFallback: fonts.fallbackBold,
      fontSize: size,
      color: color,
    );
    pw.TextStyle sans(
      double size, {
      PdfColor color = _ink,
      bool bold = false,
      double height = 1.35,
    }) => pw.TextStyle(
      font: bold ? fonts.sansBold : fonts.sans,
      fontFallback: bold ? fonts.fallbackBold : fonts.fallback,
      fontSize: size,
      color: color,
      lineSpacing: size * (height - 1),
    );
    pw.TextStyle label(double size, {PdfColor color = _muted}) => pw.TextStyle(
      font: fonts.mono,
      fontFallback: fonts.fallback,
      fontSize: size,
      color: color,
      letterSpacing: track(1.2),
    );

    /// [text] as a line of the report. Arabic is set a word at a time, laid
    /// out right to left by a Wrap: the PDF's own right-to-left setting places
    /// each word by how wide its ink is rather than by how far it advances,
    /// and the long tails of letters like ر reach left past the advance, so
    /// the word after one would close up against it. Latin words among the
    /// Arabic (a horse's name) are kept together, left to right.
    pw.Widget line(
      String text, {
      required pw.TextStyle style,
      pw.TextDirection? textDirection,
    }) {
      if (language != AppLanguage.arabic ||
          textDirection != null ||
          !text.contains(' ')) {
        return pw.Text(text, style: style, textDirection: textDirection);
      }
      final size = style.fontSize ?? 12;
      return pw.Wrap(
        spacing: size * 0.5,
        runSpacing: style.lineSpacing ?? 0,
        children: [
          for (final chunk in _bidiChunks(text))
            pw.Text(
              chunk,
              style: style,
              textDirection: _latin.hasMatch(chunk)
                  ? pw.TextDirection.ltr
                  : pw.TextDirection.rtl,
            ),
        ],
      );
    }

    // Water and feed as the app has them: time spent, and how many times.
    final pillars = [
      (
        l.pillarHydration,
        spanLabel(l, report.drinkingSeconds),
        '',
        l.drinksCount(report.drinks),
      ),
      (
        l.pillarNutrition,
        spanLabel(l, report.eatingSeconds),
        '',
        l.mealsCount(report.meals),
      ),
      (
        l.pillarMovement,
        report.activeHours.toStringAsFixed(1),
        l.unitHours,
        report.movementIn(l),
      ),
      (
        l.pillarCare,
        '${report.careVisits}',
        '',
        l.careVisits(report.careVisits),
      ),
    ];

    doc.addPage(
      pw.MultiPage(
        pageFormat: pageFormat,
        textDirection: rtl ? pw.TextDirection.rtl : pw.TextDirection.ltr,
        margin: const pw.EdgeInsets.fromLTRB(48, 40, 48, 40),
        header: (context) => pw.Padding(
          padding: const pw.EdgeInsets.only(bottom: 20),
          child: pw.Column(
            children: [
              pw.Row(
                children: [
                  line(
                    'HCS',
                    style: serif(18, color: _gold),
                    textDirection: pw.TextDirection.ltr,
                  ),
                  pw.Spacer(),
                  line(l.reportPdfTitle.toUpperCase(), style: label(8)),
                ],
              ),
              pw.SizedBox(height: 8),
              pw.Divider(color: _rule, thickness: 0.6, height: 1),
            ],
          ),
        ),
        footer: (context) => pw.Padding(
          padding: const pw.EdgeInsets.only(top: 16),
          child: pw.Row(
            children: [
              pw.Expanded(
                child: line(
                  l.reportPdfPrepared(
                    DateFormat.yMMMd(locale)
                        .add_Hm()
                        .format(now ?? DateTime.now()),
                  ),
                  style: sans(8, color: _muted),
                ),
              ),
              line(
                '${context.pageNumber} / ${context.pagesCount}',
                style: label(8),
                textDirection: pw.TextDirection.ltr,
              ),
            ],
          ),
        ),
        build: (context) => [
          // Who and when.
          line(horse.name, style: serif(30)),
          pw.SizedBox(height: 4),
          // In three pieces, so the dot stays between the two whatever the
          // direction.
          pw.Row(
            children: [
              line(horse.breed.toUpperCase(), style: label(9)),
              pw.Padding(
                padding: const pw.EdgeInsets.symmetric(horizontal: 6),
                child: pw.Text('·', style: label(9)),
              ),
              line(horse.plate(l).toUpperCase(), style: label(9)),
            ],
          ),
          pw.SizedBox(height: 10),
          line(
            DateFormat.yMMMMEEEEd(locale).format(report.date),
            style: sans(12, color: _gold, bold: true),
          ),
          pw.SizedBox(height: 22),

          // The day's vitality, and what it was like.
          pw.Container(
            padding: const pw.EdgeInsets.all(18),
            decoration: pw.BoxDecoration(
              color: _panel,
              borderRadius: pw.BorderRadius.circular(10),
              border: pw.Border.all(color: _rule, width: 0.6),
            ),
            child: pw.Row(
              children: [
                pw.SizedBox(
                  width: 92,
                  height: 92,
                  child: pw.Stack(
                    alignment: pw.Alignment.center,
                    children: [
                      pw.SizedBox(
                        width: 92,
                        height: 92,
                        child: pw.CircularProgressIndicator(
                          value: report.wellness.clamp(0, 1).toDouble(),
                          color: _gold,
                          backgroundColor: _rule,
                          strokeWidth: 6,
                        ),
                      ),
                      pw.Column(
                        mainAxisSize: pw.MainAxisSize.min,
                        children: [
                          line(
                            percentLabel(report.wellness),
                            style: serif(20),
                            textDirection: pw.TextDirection.ltr,
                          ),
                          line(l.vitality, style: label(6.5)),
                        ],
                      ),
                    ],
                  ),
                ),
                pw.SizedBox(width: 20),
                pw.Expanded(
                  child: pw.Column(
                    crossAxisAlignment: pw.CrossAxisAlignment.start,
                    children: [
                      line(report.titleIn(l), style: serif(17)),
                      pw.SizedBox(height: 6),
                      line(
                        l.reportSentence(
                          horse.name,
                          report.moodIn(l),
                          l.whenOn(dayMonth(report.date, locale)),
                        ),
                        style: sans(11, color: _soft, height: 1.5),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
          pw.SizedBox(height: 18),

          // The four pillars.
          pw.Row(
            crossAxisAlignment: pw.CrossAxisAlignment.start,
            children: [
              for (final (i, (name, value, unit, note)) in pillars.indexed) ...[
                if (i > 0) pw.SizedBox(width: 10),
                pw.Expanded(
                  child: pw.Container(
                    padding: const pw.EdgeInsets.symmetric(
                      horizontal: 12,
                      vertical: 12,
                    ),
                    decoration: pw.BoxDecoration(
                      borderRadius: pw.BorderRadius.circular(8),
                      border: pw.Border.all(color: _rule, width: 0.6),
                    ),
                    child: pw.Column(
                      crossAxisAlignment: pw.CrossAxisAlignment.start,
                      children: [
                        line(name.toUpperCase(), style: label(7)),
                        pw.SizedBox(height: 8),
                        pw.Row(
                          crossAxisAlignment: pw.CrossAxisAlignment.end,
                          children: [
                            line(
                              value,
                              style: serif(20),
                              textDirection: pw.TextDirection.ltr,
                            ),
                            if (unit.isNotEmpty) ...[
                              pw.SizedBox(width: 3),
                              pw.Padding(
                                padding: const pw.EdgeInsets.only(bottom: 3),
                                child: line(
                                  unit,
                                  style: sans(9, color: _muted),
                                ),
                              ),
                            ],
                          ],
                        ),
                        pw.SizedBox(height: 4),
                        line(note, style: sans(9, color: _gold, bold: true)),
                      ],
                    ),
                  ),
                ),
              ],
            ],
          ),
          pw.SizedBox(height: 26),

          // The day's videos, each a link anyone can open to watch it.
          pw.Row(
            children: [
              line(l.reportVideos, style: label(8.5, color: _soft)),
              pw.Spacer(),
              line(l.videosCount(report.videos.length), style: label(8)),
            ],
          ),
          pw.SizedBox(height: 8),
          pw.Divider(color: _rule, thickness: 0.6, height: 1),
          if (report.videos.isEmpty)
            pw.Padding(
              padding: const pw.EdgeInsets.symmetric(vertical: 10),
              child: line(l.videosNone, style: sans(10, color: _muted)),
            ),
          for (final (title, videos) in groupVideos(l, report.videos)) ...[
            pw.Padding(
              padding: const pw.EdgeInsets.only(top: 14, bottom: 2),
              child: pw.Row(
                children: [
                  line(title, style: serif(13)),
                  pw.Spacer(),
                  line(l.videosCount(videos.length), style: label(7.5)),
                ],
              ),
            ),
            for (final video in videos)
              pw.Container(
                padding: const pw.EdgeInsets.symmetric(vertical: 10),
                decoration: const pw.BoxDecoration(
                  border: pw.Border(
                    bottom: pw.BorderSide(color: _rule, width: 0.6),
                  ),
                ),
                child: pw.Row(
                  children: [
                    pw.SizedBox(
                      width: 48,
                      child: line(
                        video.time,
                        style: label(9.5, color: _gold),
                        textDirection: pw.TextDirection.ltr,
                      ),
                    ),
                    pw.SizedBox(width: 12),
                    pw.Expanded(
                      child: pw.Row(
                        children: [
                          line(
                            video.kind.label(l),
                            style: sans(12, bold: true),
                          ),
                          if (video.seconds != null) ...[
                            pw.SizedBox(width: 8),
                            line(
                              spanLabel(l, video.seconds!),
                              style: sans(9, color: _muted),
                              textDirection: pw.TextDirection.ltr,
                            ),
                          ],
                        ],
                      ),
                    ),
                    pw.UrlLink(
                      destination: videoLink(video).toString(),
                      child: line(
                        l.watchVideo,
                        style: sans(9.5, color: _gold, bold: true),
                      ),
                    ),
                  ],
                ),
              ),
          ],
        ],
      ),
    );
    return doc.save();
  }

  static Future<_Fonts>? _fonts;
}

/// A Latin letter.
final _latin = RegExp('[A-Za-z]');

/// An Arabic or Hebrew letter.
final _rtl = RegExp('[\u0590-\u08FF]');

/// [text]'s words in the order they are read, with each run of Latin words
/// kept as one — and with anything between two of them that is in no script
/// at all, like the `&` of `Vibrant & Calm`.
List<String> _bidiChunks(String text) {
  final words = text.split(' ').where((w) => w.isNotEmpty).toList();
  bool latin(int i) => i >= 0 && i < words.length && _latin.hasMatch(words[i]);
  bool neutral(int i) => !_latin.hasMatch(words[i]) && !_rtl.hasMatch(words[i]);
  final chunks = <String>[];
  var inRun = false;
  for (var i = 0; i < words.length; i++) {
    final joins = latin(i) || (neutral(i) && inRun && latin(i + 1));
    if (joins && inRun) {
      chunks.last = '${chunks.last} ${words[i]}';
    } else {
      chunks.add(words[i]);
    }
    inRun = joins;
  }
  return chunks;
}

const _ink = PdfColor.fromInt(0xFF201A15);
const _soft = PdfColor.fromInt(0xFF51463B);
const _muted = PdfColor.fromInt(0xFF766A5E);
const _gold = PdfColor.fromInt(0xFF8D6937);
const _rule = PdfColor.fromInt(0xFFE2D7CB);
const _panel = PdfColor.fromInt(0xFFF7F1EA);

/// The faces a report is set in, for one language.
///
/// English is in the app's own: Manrope, Playfair and JetBrains Mono. Arabic
/// and Hebrew are wholly in a face of their own script that also has Latin
/// letters and digits, IBM Plex Sans Arabic and Alef: the PDF's line setting keeps a line's
/// words and spaces in order only while it stays in one face, so a horse's
/// Latin name or a date's figures among Arabic must not switch to another.
class _Faces {
  const _Faces({
    required this.sans,
    required this.sansBold,
    required this.serif,
    required this.mono,
    required this.fallback,
    required this.fallbackBold,
  });

  final pw.Font sans;
  final pw.Font sansBold;
  final pw.Font serif;
  final pw.Font mono;
  final List<pw.Font> fallback;
  final List<pw.Font> fallbackBold;
}

/// Every face a report may be set in, read once from the bundle.
class _Fonts {
  const _Fonts(this._all);

  final List<pw.Font> _all;

  pw.Font get _manrope => _all[0];
  pw.Font get _manropeBold => _all[1];
  pw.Font get _playfair => _all[2];
  pw.Font get _mono => _all[3];
  pw.Font get _plex => _all[4];
  pw.Font get _plexBold => _all[5];
  pw.Font get _alef => _all[6];
  pw.Font get _alefBold => _all[7];

  _Faces forLanguage(AppLanguage language) => switch (language) {
    AppLanguage.english => _Faces(
      sans: _manrope,
      sansBold: _manropeBold,
      serif: _playfair,
      mono: _mono,
      // A horse or a place named in Arabic or Hebrew.
      fallback: [_plex, _alef],
      fallbackBold: [_plexBold, _alefBold],
    ),
    AppLanguage.arabic => _Faces(
      sans: _plex,
      sansBold: _plexBold,
      serif: _plexBold,
      mono: _plex,
      fallback: [_manrope, _alef],
      fallbackBold: [_manropeBold, _alefBold],
    ),
    AppLanguage.hebrew => _Faces(
      sans: _alef,
      sansBold: _alefBold,
      serif: _alefBold,
      mono: _alef,
      fallback: [_manrope, _plex],
      fallbackBold: [_manropeBold, _plexBold],
    ),
  };

  static Future<_Fonts> load() async {
    Future<pw.Font> font(String asset) async =>
        pw.Font.ttf(await rootBundle.load(asset));
    return _Fonts(
      await Future.wait([
        font('assets/fonts/Manrope-Regular.ttf'),
        font('assets/fonts/Manrope-Bold.ttf'),
        font('assets/fonts/PlayfairDisplay-Bold.ttf'),
        font('assets/fonts/JetBrainsMono-Medium.ttf'),
        font('assets/fonts/pdf/IBMPlexSansArabic-Regular.ttf'),
        font('assets/fonts/pdf/IBMPlexSansArabic-Bold.ttf'),
        font('assets/fonts/pdf/Alef-Regular.ttf'),
        font('assets/fonts/pdf/Alef-Bold.ttf'),
      ]),
    );
  }
}
