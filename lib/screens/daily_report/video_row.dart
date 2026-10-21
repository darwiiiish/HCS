import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../data/video_links.dart';
import '../../models/horse_report.dart';
import '../../l10n/labels.dart';
import '../../theme/app_colors.dart';
import '../../widgets/hcs_contact_sheet.dart';
import 'daily_report_text.dart';

/// One of the day's videos: what it shows, when and for how long. Tapping it
/// opens the video's link, which plays just the clip for anyone holding it;
/// the link icon copies that link to pass on.
class VideoRow extends StatelessWidget {
  const VideoRow({super.key, required this.video});

  final ReportVideo video;

  Future<void> _copy(BuildContext context) async {
    final messenger = ScaffoldMessenger.maybeOf(context);
    final copied = context.l10n.linkCopied;
    await Clipboard.setData(ClipboardData(text: videoLink(video).toString()));
    messenger?.showSnackBar(
      SnackBar(
        backgroundColor: AppColors.surfaceContainerHigh,
        content: Text(copied, style: TextStyle(color: AppColors.onSurface)),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final seconds = video.seconds;
    final when = seconds == null
        ? video.time
        : '${video.time} · ${spanLabel(l, seconds)}';
    return Semantics(
      button: true,
      label: '${video.kind.label(l)}, $when',
      child: Material(
        color: AppColors.surfaceContainer.withValues(alpha: 0.7),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(12),
          side: BorderSide(
            color: AppColors.surfaceContainerHigh.withValues(alpha: 0.9),
          ),
        ),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: () => openExternal(context, videoLink(video)),
          child: Padding(
            padding: const EdgeInsetsDirectional.fromSTEB(14, 10, 4, 10),
            child: Row(
              children: [
                Icon(
                  Icons.play_circle_outline,
                  size: 22,
                  color: AppColors.primary,
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        video.kind.label(l),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: DailyReportText.serif(
                          16,
                          color: AppColors.onSurface,
                        ),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        when,
                        style: DailyReportText.mono(
                          11,
                          color: AppColors.onSurfaceVariant,
                        ),
                      ),
                    ],
                  ),
                ),
                IconButton(
                  tooltip: l.copyLink,
                  onPressed: () => _copy(context),
                  icon: Icon(Icons.link, size: 20, color: AppColors.outline),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
