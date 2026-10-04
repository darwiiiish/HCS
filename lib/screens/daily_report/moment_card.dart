import 'package:flutter/material.dart';

import '../../models/horse_report.dart';
import '../../theme/app_colors.dart';
import 'daily_report_text.dart';

/// A clip the stall camera kept, with where and when over the bottom of it.
class MomentCard extends StatelessWidget {
  const MomentCard({
    super.key,
    required this.moment,
    required this.frame,
    required this.onPlay,
  });

  final ReportMoment moment;
  final String frame;
  final void Function(ReportMoment moment, String frame) onPlay;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      excludeSemantics: true,
      label: '${moment.title}, ${moment.time} at ${moment.place}. Play clip',
      child: GestureDetector(
        onTap: () => onPlay(moment, frame),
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
                Center(
                  child: Container(
                    width: 40,
                    height: 40,
                    decoration: BoxDecoration(
                      color: Colors.black.withValues(alpha: 0.45),
                      shape: BoxShape.circle,
                    ),
                    child: const Icon(
                      Icons.play_arrow_rounded,
                      size: 22,
                      color: AppColors.primary,
                    ),
                  ),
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
                        style: DailyReportText.mono(
                          10,
                          color: AppColors.primary,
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
      ),
    );
  }
}
