import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:pdf/pdf.dart' show PdfPageFormat;
import 'package:printing/printing.dart';

import '../../l10n/labels.dart';
import '../../models/horse.dart';
import '../../models/horse_report.dart';
import '../../services/report_pdf.dart';
import '../../theme/app_colors.dart';
import '../../theme/app_fonts.dart';
import '../../utils/formatters.dart';

/// What the member can do with a report's PDF.
enum ReportExport {
  /// Hands it to another app — a message, an email, the phone's files.
  share,

  /// Opens the phone's print sheet, where it can also be saved as a file.
  saveOrPrint,
}

/// The way to take a report off the phone, at the top of the report: as a
/// PDF to share, or to keep or print. Spins while the PDF is being made.
class ReportShareButton extends StatefulWidget {
  const ReportShareButton({
    super.key,
    required this.horse,
    required this.report,
  });

  final Horse horse;
  final DailyReport report;

  @override
  State<ReportShareButton> createState() => _ReportShareButtonState();
}

class _ReportShareButtonState extends State<ReportShareButton> {
  bool _working = false;

  Future<void> _open() async {
    HapticFeedback.selectionClick();
    final l = context.l10n;
    final language = context.appLanguage;
    final messenger = ScaffoldMessenger.maybeOf(context);
    // Where the button is, for the share sheet to point from on a tablet.
    final box = context.findRenderObject() as RenderBox?;
    final from = box == null ? null : box.localToGlobal(Offset.zero) & box.size;

    final export = await showReportExportSheet(
      context,
      horse: widget.horse,
      report: widget.report,
    );
    if (export == null || !mounted) return;

    setState(() => _working = true);
    try {
      Future<Uint8List> build([PdfPageFormat? pageFormat]) => ReportPdf.build(
        horse: widget.horse,
        report: widget.report,
        l: l,
        language: language,
        pageFormat: pageFormat ?? PdfPageFormat.a4,
      );
      final name = ReportPdf.fileName(widget.horse, widget.report);
      switch (export) {
        case ReportExport.share:
          await Printing.sharePdf(
            bytes: await build(),
            filename: name,
            bounds: from,
            subject: name.replaceAll('.pdf', ''),
          );
        case ReportExport.saveOrPrint:
          // Set on whatever paper the print dialog is on, as it asks.
          await Printing.layoutPdf(onLayout: build, name: name);
      }
    } catch (error) {
      debugPrint('Report PDF failed: $error');
      messenger?.showSnackBar(
        SnackBar(
          backgroundColor: AppColors.surfaceContainerHigh,
          content: Text(
            l.reportPdfFailed,
            style: TextStyle(color: AppColors.onSurfaceVariant),
          ),
        ),
      );
    } finally {
      if (mounted) setState(() => _working = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Semantics(
      label: context.l10n.reportShare,
      button: true,
      excludeSemantics: true,
      child: IconButton(
        onPressed: _working ? null : _open,
        icon: _working
            ? SizedBox.square(
                dimension: 18,
                child: CircularProgressIndicator(
                  strokeWidth: 2,
                  color: AppColors.primary,
                ),
              )
            : const Icon(Icons.ios_share, size: 20),
        color: AppColors.onSurfaceVariant,
        splashRadius: 20,
      ),
    );
  }
}

/// Slides up the ways to take [report] off the phone; null if dismissed.
Future<ReportExport?> showReportExportSheet(
  BuildContext context, {
  required Horse horse,
  required DailyReport report,
}) {
  return showModalBottomSheet<ReportExport>(
    context: context,
    isScrollControlled: true,
    backgroundColor: Colors.transparent,
    barrierColor: AppColors.scrim,
    builder: (context) {
      final l = context.l10n;
      final subtitle =
          '${horse.name} · ${dayMonth(report.date, context.localeTag)}';
      return SafeArea(
        // A Material rather than a decoration, so the actions' highlights
        // show.
        child: Padding(
          padding: const EdgeInsets.fromLTRB(12, 0, 12, 12),
          child: Material(
            color: AppColors.surfaceContainerLow,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(24),
              side: BorderSide(
                color: AppColors.surfaceContainerHigh.withValues(alpha: 0.8),
              ),
            ),
            child: Padding(
              padding: const EdgeInsets.fromLTRB(20, 12, 20, 12),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Center(
                    child: Container(
                      width: 36,
                      height: 4,
                      decoration: BoxDecoration(
                        color: AppColors.surfaceContainerHigh,
                        borderRadius: BorderRadius.circular(2),
                      ),
                    ),
                  ),
                  const SizedBox(height: 20),
                  Text(
                    l.reportShare,
                    style: TextStyle(
                      fontFamily: AppFonts.serif,
                      fontSize: 20,
                      height: 1.2,
                      fontWeight: FontWeight.w600,
                      color: AppColors.onSurface,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    subtitle,
                    style: TextStyle(
                      fontFamily: AppFonts.sans,
                      fontSize: 13,
                      color: AppColors.outline,
                    ),
                  ),
                  const SizedBox(height: 8),
                  _ExportAction(
                    key: const ValueKey('report-share-pdf'),
                    icon: Icons.ios_share,
                    label: l.reportSharePdf,
                    detail: l.reportSharePdfDetail,
                    onTap: () => Navigator.of(context).pop(ReportExport.share),
                  ),
                  _ExportAction(
                    key: const ValueKey('report-save-pdf'),
                    icon: Icons.download_outlined,
                    label: l.reportSavePdf,
                    detail: l.reportSavePdfDetail,
                    onTap: () =>
                        Navigator.of(context).pop(ReportExport.saveOrPrint),
                  ),
                ],
              ),
            ),
          ),
        ),
      );
    },
  );
}

class _ExportAction extends StatelessWidget {
  const _ExportAction({
    super.key,
    required this.icon,
    required this.label,
    required this.detail,
    required this.onTap,
  });

  final IconData icon;
  final String label;
  final String detail;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return ListTile(
      contentPadding: EdgeInsets.zero,
      leading: Icon(icon, color: AppColors.primary),
      title: Text(
        label,
        style: TextStyle(
          fontFamily: AppFonts.sans,
          fontSize: 15,
          fontWeight: FontWeight.w600,
          color: AppColors.onSurface,
        ),
      ),
      subtitle: Text(
        detail,
        style: TextStyle(
          fontFamily: AppFonts.sans,
          fontSize: 13,
          color: AppColors.outline,
        ),
      ),
      onTap: onTap,
    );
  }
}
