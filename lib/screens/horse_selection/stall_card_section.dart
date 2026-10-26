import 'package:flutter/material.dart';

import '../../l10n/labels.dart';
import '../../models/horse.dart';
import '../../services/app_tour.dart';
import '../../widgets/tour_target.dart';
import 'enter_stall_button.dart';
import 'stall_card.dart';

/// The card under the stage: the horse in front and the way into its stall,
/// or why there is none. It rises into place once, when the yard is up, or
/// is not coming, or there is only an error to show.
class StallCardSection extends StatelessWidget {
  const StallCardSection({
    super.key,
    required this.entrance,
    required this.horizontalEntrance,
    required this.compact,
    required this.horse,
    required this.loading,
    required this.error,
    required this.translation,
    required this.onShowTranslationHistory,
    required this.onEnterStall,
    required this.onRetry,
    this.onSwipe,
  });

  /// 0 before the card has risen into place, 1 after.
  final Animation<double> entrance;

  /// Whether the card comes in sideways, from the end of the line, rather than
  /// up from below.
  final bool horizontalEntrance;
  final bool compact;

  /// The horse in front; null when the member has none or they are not yet
  /// read.
  final Horse? horse;

  /// Whether the member's horses are still being read for the first time.
  final bool loading;

  /// Why the horses could not be read, while there are none to show.
  final Object? error;

  /// What the translator box is saying, if anything.
  final String? translation;
  final VoidCallback onShowTranslationHistory;
  final VoidCallback onEnterStall;

  /// Reads the horses again.
  final VoidCallback onRetry;

  /// A swipe across the card, to step to another horse; null with only one.
  final GestureDragEndCallback? onSwipe;

  @override
  Widget build(BuildContext context) {
    // A sideways entrance comes in from the end of the line, the side the
    // stage is not on.
    final fromEnd = Directionality.of(context) == TextDirection.ltr ? 1 : -1;
    return FadeTransition(
      opacity: entrance,
      child: AnimatedBuilder(
        animation: entrance,
        builder: (context, child) => Transform.translate(
          offset: horizontalEntrance
              ? Offset((1 - entrance.value) * 24 * fromEnd, 0)
              : Offset(0, (1 - entrance.value) * 24),
          child: child,
        ),
        child: GestureDetector(
          onHorizontalDragEnd: onSwipe,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: _cards(context),
          ),
        ),
      ),
    );
  }

  List<Widget> _cards(BuildContext context) {
    final l = context.l10n;
    final horse = this.horse;
    final gap = SizedBox(height: compact ? 10 : 12);
    if (horse != null) {
      return [
        TourTarget(
          stop: TourStop.card,
          child: StallCard(
            horse: horse,
            compact: compact,
            translation: translation,
            onShowTranslationHistory: onShowTranslationHistory,
          ),
        ),
        gap,
        TourTarget(
          stop: TourStop.enter,
          onActivate: onEnterStall,
          child: EnterStallButton(onPressed: onEnterStall),
        ),
      ];
    }
    final error = this.error;
    if (error != null) {
      return [
        StableNoticeCard(
          compact: compact,
          title: l.cantReachHcs,
          message: describeFailure(l, error),
        ),
        gap,
        EnterStallButton.quiet(label: l.tryAgain, onPressed: onRetry),
      ];
    }
    if (loading) {
      return [
        // The tour waits here for the horse's card and the way into its stall.
        TourPending(
          page: TourPage.stable,
          child: StableNoticeCard(
            compact: compact,
            title: l.loadingHorses,
            message: l.fetchingHorses,
          ),
        ),
      ];
    }
    return [
      StableNoticeCard(
        compact: compact,
        chip: l.emptyChip,
        title: l.noHorsesTitle,
        message: l.noHorsesMessage,
      ),
    ];
  }
}
