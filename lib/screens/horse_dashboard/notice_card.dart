import 'package:flutter/material.dart';

import '../../models/horse_day.dart';
import '../../theme/app_colors.dart';
import '../../theme/app_fonts.dart';

/// Something the server wants the member to know about the horse now: an
/// alert, the stall camera's AI being offline, the horse out of its stall.
/// Worded by the server in the member's language.
class NoticeCard extends StatelessWidget {
  const NoticeCard({super.key, required this.notice});

  final Notice notice;

  @override
  Widget build(BuildContext context) {
    final (tint, icon) = switch (notice.tone) {
      NoticeTone.alert => (AppColors.error, Icons.warning_amber_rounded),
      NoticeTone.warn => (AppColors.primary, Icons.videocam_off_outlined),
      NoticeTone.info => (AppColors.onSurfaceVariant, Icons.info_outline),
    };
    return Semantics(
      liveRegion: notice.tone == NoticeTone.alert,
      child: Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: Color.alphaBlend(tint.withValues(alpha: 0.08), AppColors.surfaceContainerLow),
          borderRadius: BorderRadius.circular(18),
          border: Border.all(color: tint.withValues(alpha: 0.45)),
        ),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Icon(icon, color: tint, size: 22),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    notice.title,
                    style: TextStyle(
                      fontFamily: AppFonts.sans,
                      fontSize: 15,
                      fontWeight: FontWeight.w700,
                      color: notice.tone == NoticeTone.info ? AppColors.onSurface : tint,
                    ),
                  ),
                  if (notice.body.isNotEmpty) ...[
                    const SizedBox(height: 3),
                    Text(
                      notice.body,
                      style: TextStyle(
                        fontFamily: AppFonts.sans,
                        fontSize: 13,
                        height: 1.35,
                        color: AppColors.onSurfaceVariant,
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
