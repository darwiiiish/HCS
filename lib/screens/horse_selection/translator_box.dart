import '../../theme/app_fonts.dart';

import 'package:flutter/material.dart';

import '../../theme/app_colors.dart';
import '../../theme/type_face.dart';
import '../../l10n/labels.dart';

/// The little box "translating" whatever the horse's current sound means —
/// filled in from [HorseDialogue] each time the horse greets, is nudged, or
/// rears up, and quiet the rest of the time. A tap opens this visit's log of
/// everything it has shown so far; see [onTap].
///
/// The lines are playful guesses picked at random, not anything measured,
/// and the box sits beside the horse's real status, so it says so: in what a
/// screen reader reads out, and at the foot of the log.
class TranslatorBox extends StatelessWidget {
  const TranslatorBox({super.key, required this.line, required this.onTap});

  final String? line;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final currentLine = line;
    // Read out ahead of the line itself, which the box still exposes.
    return Semantics(
      label: context.l10n.translatorLabel,
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(14),
          child: Container(
            width: double.infinity,
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
            decoration: BoxDecoration(
              color: AppColors.surfaceContainerLowest.withValues(alpha: 0.9),
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: AppColors.surfaceContainerHigh),
            ),
            child: Row(
              children: [
                Icon(
                  Icons.record_voice_over_outlined,
                  size: 15,
                  color: AppColors.primary.withValues(alpha: 0.9),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: AnimatedSwitcher(
                    duration: const Duration(milliseconds: 220),
                    child: currentLine == null
                        ? Text(
                            context.l10n.translatorQuiet,
                            key: const ValueKey('translator-quiet'),
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                            textAlign: TextAlign.center,
                            style: TextStyle(
                              fontFamily: AppFonts.sans,
                              fontSize: 12,
                              height: 16 / 12,
                              color: AppColors.outline,
                            ),
                          )
                        : Text(
                            currentLine,
                            key: ValueKey(currentLine),
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                            textAlign: TextAlign.center,
                            style: TextStyle(
                              fontFamily: AppFonts.sans,
                              fontSize: 12,
                              height: 16 / 12,
                              fontStyle: FontStyle.italic,
                              fontWeight: FontWeight.w600,
                              color: AppColors.onSurface,
                            ),
                          ),
                  ),
                ),
                const SizedBox(width: 8),
                Icon(
                  Icons.history,
                  size: 14,
                  color: AppColors.outline.withValues(alpha: 0.7),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// The translator box's log for the horse currently at the front: everything
/// it has "said" since it was brought forward, newest first. Opened from a
/// tap on [TranslatorBox]; empties out the moment a different bay takes its
/// place, or the member leaves the screen, so it never outlives the horse it
/// belongs to.
class TranslationHistorySheet extends StatelessWidget {
  const TranslationHistorySheet({
    super.key,
    required this.horseName,
    required this.lines,
  });

  final String horseName;
  final List<String> lines;

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      child: Container(
        margin: const EdgeInsets.fromLTRB(12, 0, 12, 12),
        constraints: BoxConstraints(
          maxHeight: MediaQuery.of(context).size.height * 0.6,
        ),
        decoration: BoxDecoration(
          color: AppColors.surfaceContainerLow,
          borderRadius: BorderRadius.circular(24),
          border: Border.all(
            color: AppColors.surfaceContainerHigh.withValues(alpha: 0.8),
          ),
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 18, 20, 12),
              child: Row(
                children: [
                  Icon(
                    Icons.record_voice_over_outlined,
                    size: 16,
                    color: AppColors.primary.withValues(alpha: 0.9),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Text(
                      context.l10n.translatorHistoryTitle(horseName),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        fontFamily: AppFonts.sans,
                        fontSize: 11,
                        height: 14 / 11,
                        fontWeight: FontWeight.w700,
                        letterSpacing: tracking(1.2),
                        color: AppColors.outline,
                      ),
                    ),
                  ),
                ],
              ),
            ),
            Flexible(
              child: lines.isEmpty
                  ? Padding(
                      padding: const EdgeInsets.fromLTRB(20, 0, 20, 24),
                      child: Text(
                        context.l10n.translatorHistoryEmpty,
                        style: TextStyle(
                          fontFamily: AppFonts.sans,
                          fontSize: 13,
                          height: 18 / 13,
                          color: AppColors.outline,
                        ),
                      ),
                    )
                  : ListView.separated(
                      shrinkWrap: true,
                      padding: const EdgeInsets.fromLTRB(20, 0, 20, 20),
                      itemCount: lines.length,
                      separatorBuilder: (context, _) => Divider(
                        height: 20,
                        color: AppColors.surfaceContainerHigh.withValues(
                          alpha: 0.6,
                        ),
                      ),
                      itemBuilder: (context, index) => Text(
                        lines[index],
                        style: TextStyle(
                          fontFamily: AppFonts.sans,
                          fontSize: 13,
                          height: 19 / 13,
                          fontStyle: FontStyle.italic,
                          color: AppColors.onSurface,
                        ),
                      ),
                    ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 0, 20, 18),
              child: Text(
                context.l10n.translatorDisclaimer,
                style: TextStyle(
                  fontFamily: AppFonts.sans,
                  fontSize: 11,
                  height: 15 / 11,
                  color: AppColors.outline,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
