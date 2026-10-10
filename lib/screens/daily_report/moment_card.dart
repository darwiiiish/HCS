import 'package:flutter/material.dart';

import '../../models/horse_report.dart';
import '../../l10n/labels.dart';
import '../../theme/app_colors.dart';
import '../../widgets/camera/no_feed_badge.dart';
import 'daily_report_text.dart';

/// A moment the stall camera noted, with where and when over the bottom of
/// a picture of it.
///
/// Recorded clips are not kept yet, so the picture is the stall's sample
/// still, badged as one so it does not pass for footage of the moment, and
/// there is nothing to play.
class MomentCard extends StatelessWidget {
  const MomentCard({super.key, required this.moment, required this.frame});

  final ReportMoment moment;
  final String frame;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      container: true,
      excludeSemantics: true,
      label: context.l10n.momentSemantics(
        moment.title,
        moment.time,
        moment.place,
      ),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(12),
        child: SizedBox(
          height: 176,
          child: Stack(
            fit: StackFit.expand,
            children: [
              Image.asset(frame, fit: BoxFit.cover),
              const DecoratedBox(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.bottomCenter,
                    end: Alignment.topCenter,
                    colors: [
                      Color(0xCC000000),
                      Color(0x33000000),
                      Color(0x00000000),
                    ],
                  ),
                ),
              ),
              PositionedDirectional(
                top: 12,
                end: 12,
                child: NoFeedBadge(label: context.l10n.badgeSample),
              ),
              Positioned(
                left: 16,
                right: 16,
                bottom: 12,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      '${moment.time} • ${moment.place}',
                      // Over the photo, which is dark in either theme.
                      style: DailyReportText.mono(
                        11,
                        color: AppPalette.dark.primary,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      moment.title,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: DailyReportText.serif(16, color: Colors.white),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
