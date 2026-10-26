import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../data/video_links.dart';
import '../../models/horse_report.dart';
import '../../l10n/labels.dart';
import '../../theme/app_colors.dart';
import '../../widgets/camera/recording_viewer.dart';
import 'daily_report_text.dart';

/// The mark of the group [kinds] are filed under.
IconData videoGroupIcon(Set<ReportVideoKind> kinds) => switch (kinds.first) {
  ReportVideoKind.drinking => Icons.water_drop_outlined,
  ReportVideoKind.eating => Icons.grass,
  ReportVideoKind.out || ReportVideoKind.back => Icons.logout_rounded,
  ReportVideoKind.care => Icons.person_outline,
};

/// One group of the day's videos: a card naming it and counting them, which
/// opens to list them.
class VideoGroup extends StatefulWidget {
  const VideoGroup({
    super.key,
    required this.title,
    required this.icon,
    required this.videos,
  });

  final String title;
  final IconData icon;
  final List<ReportVideo> videos;

  @override
  State<VideoGroup> createState() => _VideoGroupState();
}

class _VideoGroupState extends State<VideoGroup> {
  bool _open = false;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return Material(
      color: AppColors.surfaceContainer.withValues(alpha: 0.7),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(12),
        side: BorderSide(
          color: AppColors.surfaceContainerHigh.withValues(alpha: 0.9),
        ),
      ),
      clipBehavior: Clip.antiAlias,
      child: Column(
        children: [
          Semantics(
            button: true,
            expanded: _open,
            child: InkWell(
              onTap: () => setState(() => _open = !_open),
              child: Padding(
                padding: const EdgeInsetsDirectional.fromSTEB(14, 14, 12, 14),
                child: Row(
                  children: [
                    Icon(widget.icon, size: 20, color: AppColors.primary),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Text(
                        widget.title,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: DailyReportText.serif(
                          16,
                          color: AppColors.onSurface,
                        ),
                      ),
                    ),
                    Text(
                      l.videosCount(widget.videos.length),
                      style: DailyReportText.mono(
                        10,
                        color: AppColors.onSurfaceVariant.withValues(
                          alpha: 0.8,
                        ),
                      ),
                    ),
                    const SizedBox(width: 6),
                    AnimatedRotation(
                      turns: _open ? 0.5 : 0,
                      duration: const Duration(milliseconds: 180),
                      child: Icon(
                        Icons.expand_more,
                        size: 20,
                        color: AppColors.outline,
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
          if (_open)
            for (final video in widget.videos) ...[
              Divider(
                height: 1,
                color: AppColors.surfaceContainerHigh.withValues(alpha: 0.9),
              ),
              VideoRow(video: video),
            ],
        ],
      ),
    );
  }
}

/// One of the day's videos, within its group: when, and for how long (or
/// for an outing, which way). Tapping it plays the clip in the app; the link
/// icon copies the clip's link, which plays just the clip in a browser for
/// anyone holding it (as does the link in the report's PDF).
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
    final length = seconds == null ? null : spanLabel(l, seconds);
    // An outing's rows say which way; the rest are named by their group.
    final outing =
        video.kind == ReportVideoKind.out || video.kind == ReportVideoKind.back;
    final title = outing ? video.kind.label(l) : video.time;
    final detail = outing ? [video.time, ?length].join(' · ') : length ?? '';
    return Semantics(
      button: true,
      label: '${video.kind.label(l)}, ${video.time}',
      child: InkWell(
        onTap: () => Navigator.of(context).push(
          RecordingViewer.route(
            url: videoLink(video),
            title: '${video.kind.label(l)} · ${video.time}',
          ),
        ),
        child: Padding(
          padding: const EdgeInsetsDirectional.fromSTEB(14, 8, 4, 8),
          child: Row(
            children: [
              _Preview(video: video),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: DailyReportText.mono(
                        13,
                        color: AppColors.onSurface,
                        weight: FontWeight.w700,
                      ),
                    ),
                    if (detail.isNotEmpty) ...[
                      const SizedBox(height: 2),
                      Text(
                        detail,
                        style: DailyReportText.mono(
                          11,
                          color: AppColors.onSurfaceVariant,
                        ),
                      ),
                    ],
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
    );
  }
}

/// The video's thumbnail, small, with a play mark over it; the play mark
/// alone where the clip has none.
class _Preview extends StatelessWidget {
  const _Preview({required this.video});

  final ReportVideo video;

  @override
  Widget build(BuildContext context) {
    final thumb = video.thumb;
    final play = Icon(
      thumb == null ? Icons.play_circle_outline : Icons.play_circle_fill,
      size: 20,
      color: thumb == null
          ? AppColors.primary.withValues(alpha: 0.85)
          : Colors.white.withValues(alpha: 0.92),
      shadows: thumb == null
          ? null
          : const [Shadow(color: Color(0x99000000), blurRadius: 8)],
    );
    if (thumb == null) return play;
    return ClipRRect(
      borderRadius: BorderRadius.circular(8),
      child: SizedBox(
        width: 64,
        height: 40,
        child: Stack(
          fit: StackFit.expand,
          children: [
            // A dark screen under the picture while it loads, or if it fails.
            const ColoredBox(color: Colors.black),
            Image.network(
              recordingLink(thumb).toString(),
              fit: BoxFit.cover,
              // Shown at 64 x 40, 256 px wide on the densest screens. Decoded
              // at the picture's own 480 px, a report with many clips holds
              // several times the memory it uses.
              cacheWidth: 256,
              errorBuilder: (_, _, _) => const SizedBox.shrink(),
            ),
            Center(child: play),
          ],
        ),
      ),
    );
  }
}
