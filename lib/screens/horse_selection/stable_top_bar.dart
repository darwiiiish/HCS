import 'package:flutter/material.dart';

import '../../l10n/labels.dart';
import '../../services/app_tour.dart';
import '../../widgets/tour_target.dart';
import '../../widgets/support_badge.dart';
import 'circle_icon_button.dart';
import 'stable_wordmark.dart';

/// The member menu on the left, the house wordmark in the middle, and the
/// switch for the yard's sound on the right. The wordmark is laid under the
/// buttons rather than between them, so the oversized "HCS" can run the full
/// width of the bar.
class StableTopBar extends StatelessWidget {
  const StableTopBar({
    super.key,
    required this.compact,
    required this.soundOn,
    required this.onToggleSound,
  });

  final bool compact;

  /// Whether the yard's sound is on, for the speaker button to show.
  final bool soundOn;
  final VoidCallback onToggleSound;

  @override
  Widget build(BuildContext context) {
    // Trimmed by the buttons' inset, so their circles sit 20px in from the
    // edges while their tap targets reach past that.
    const inset = CircleIconButton.inset;
    return Padding(
      padding: EdgeInsets.fromLTRB(20 - inset, compact ? 4 : 10, 20 - inset, 0),
      child: SizedBox(
        height: compact ? 58 : 66,
        child: Stack(
          alignment: Alignment.center,
          // The oversized "HCS" reaches past the bar's top; it is not cut.
          clipBehavior: Clip.none,
          children: [
            StableWordmark(compact: compact),
            Align(
              alignment: AlignmentDirectional.centerStart,
              // A Builder, for a context under this screen's Scaffold.
              child: Builder(
                builder: (context) => TourTarget(
                  stop: TourStop.menu,
                  onActivate: Scaffold.of(context).openDrawer,
                  // With a red count of support's unread answers.
                  child: SupportBadge(
                    child: CircleIconButton(
                      icon: Icons.menu,
                      label: context.l10n.menu,
                      onTap: () => Scaffold.of(context).openDrawer(),
                    ),
                  ),
                ),
              ),
            ),
            Align(
              alignment: AlignmentDirectional.centerEnd,
              child: TourTarget(
                stop: TourStop.sound,
                child: CircleIconButton(
                  icon: soundOn ? Icons.volume_up : Icons.volume_off,
                  label: soundOn ? context.l10n.soundOff : context.l10n.soundOn,
                  onTap: onToggleSound,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
