import 'package:flutter/material.dart';

import '../../l10n/labels.dart';
import '../../models/horse_tap_streak.dart';
import '../../services/app_tour.dart';
import '../../services/language_controller.dart';
import '../../theme/app_colors.dart';
import '../../theme/app_fonts.dart';
import '../../theme/type_face.dart';
import '../horse_glyph.dart';
import '../horseshoe_glyph.dart';
import '../tappable.dart';
import 'tour_language_picker.dart';
import 'tour_tap_practice.dart';

/// What the tour says at a stop, with the way on.
class TourCard extends StatelessWidget {
  const TourCard({
    super.key,
    required this.stop,
    required this.name,
    required this.languages,
    required this.practised,
    required this.canGoBack,
    required this.onBack,
    required this.onNext,
    required this.onEnd,
    required this.onShowMe,
  });

  final TourStop stop;

  /// Who the tour is greeting.
  final String name;

  /// The languages the member may pick the tour's from, at
  /// [TourStop.language].
  final LanguageController? languages;

  /// How the horse has answered so far, at a [TourStop.stage] with a horse
  /// to tap; null where there is nothing to practise.
  final Set<HorseTapReaction>? practised;
  final bool canGoBack;
  final VoidCallback onBack;
  final VoidCallback onNext;
  final VoidCallback onEnd;

  /// Does a stop's tap for the member; null where there is nothing to do.
  final VoidCallback? onShowMe;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final (title, body) = _words(context);
    final step = TourStop.steps.indexOf(stop);
    final eyebrow = step < 0
        ? l.academyTitle
        : l.tourStepOf(step + 1, TourStop.steps.length);
    // A stop to tap offers to tap it for the member; one whose button is
    // not on screen (its page would not load) lets them carry on instead.
    final showMe = onShowMe;
    final primary = switch (stop) {
      TourStop.welcome => l.tourStart,
      TourStop.finish => l.tourFinish,
      _ when showMe != null => l.tourShowMe,
      _ => l.tourNext,
    };
    final onPrimary = showMe ?? onNext;
    // At the stage, the way on stays locked until the horse has answered
    // both ways.
    final practised = this.practised;
    final locked =
        practised != null && practised.length < HorseTapReaction.values.length;

    return Material(
      type: MaterialType.transparency,
      child: Container(
        padding: const EdgeInsetsDirectional.fromSTEB(18, 16, 10, 14),
        decoration: BoxDecoration(
          color: AppColors.surfaceContainerLow,
          borderRadius: BorderRadius.circular(22),
          border: Border.all(color: AppColors.primary.withValues(alpha: 0.4)),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withValues(alpha: 0.35),
              blurRadius: 30,
              offset: const Offset(0, 12),
            ),
          ],
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Container(
                  width: 40,
                  height: 40,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: AppColors.action,
                  ),
                  alignment: Alignment.center,
                  child: TourStopMark(
                    stop: stop,
                    size: 24,
                    color: AppColors.onAction,
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        eyebrow.toUpperCase(),
                        style: TextStyle(
                          fontFamily: AppFonts.mono,
                          fontSize: kMinFontSize,
                          fontWeight: FontWeight.w700,
                          letterSpacing: tracking(1.4),
                          color: AppColors.primary,
                        ),
                      ),
                      const SizedBox(height: 3),
                      Semantics(
                        header: true,
                        liveRegion: true,
                        child: Text(
                          title,
                          style: TextStyle(
                            fontFamily: AppFonts.serif,
                            fontSize: 20,
                            height: 1.2,
                            fontWeight: FontWeight.w700,
                            color: AppColors.onSurface,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
                if (stop != TourStop.finish)
                  Tappable(
                    key: const ValueKey('tour-end'),
                    label: l.tourEnd,
                    onTap: onEnd,
                    child: Padding(
                      padding: const EdgeInsetsDirectional.only(start: 8),
                      child: Text(
                        l.tourSkip.toUpperCase(),
                        style: TextStyle(
                          fontFamily: AppFonts.mono,
                          fontSize: kMinFontSize,
                          fontWeight: FontWeight.w700,
                          letterSpacing: tracking(1.4),
                          color: AppColors.onSurfaceVariant,
                        ),
                      ),
                    ),
                  ),
              ],
            ),
            const SizedBox(height: 10),
            Flexible(
              child: SingleChildScrollView(
                padding: const EdgeInsetsDirectional.only(end: 8),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    // What to do with the horse comes first, where it is
                    // seen even when the card is short of room.
                    if (practised != null) ...[
                      TourTapPractice(practised: practised),
                      if (locked) ...[
                        const SizedBox(height: 10),
                        TourPrompt(
                          icon: Icons.lock_outline,
                          text: l.tourPracticeLocked,
                        ),
                      ],
                      const SizedBox(height: 12),
                    ],
                    Text(
                      body,
                      style: TextStyle(
                        fontFamily: AppFonts.sans,
                        fontSize: 14,
                        height: 20 / 14,
                        color: AppColors.onSurfaceVariant,
                      ),
                    ),
                    if (stop == TourStop.language && languages != null) ...[
                      const SizedBox(height: 14),
                      TourLanguagePicker(
                        languages: languages!,
                        onPicked: onNext,
                      ),
                    ],
                  ],
                ),
              ),
            ),
            if (stop.action) ...[
              const SizedBox(height: 10),
              TourPrompt(icon: Icons.touch_app, text: l.tourDoIt),
            ],
            const SizedBox(height: 12),
            Padding(
              padding: const EdgeInsetsDirectional.only(end: 8),
              child: Row(
                children: [
                  if (canGoBack)
                    TextButton(
                      key: const ValueKey('tour-back'),
                      onPressed: onBack,
                      style: TextButton.styleFrom(
                        foregroundColor: AppColors.onSurfaceVariant,
                      ),
                      child: Text(
                        l.tourBack,
                        style: TextStyle(
                          fontFamily: AppFonts.sans,
                          fontSize: 14,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                  const Spacer(),
                  if (locked)
                    TourPrimaryButton(
                      key: const ValueKey('tour-next-locked'),
                      label: primary,
                      onTap: null,
                    )
                  else
                    TourPrimaryButton(
                      key: const ValueKey('tour-next'),
                      label: primary,
                      onTap: onPrimary,
                    ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  (String, String) _words(BuildContext context) {
    final l = context.l10n;
    return switch (stop) {
      TourStop.language => (l.tourLanguageTitle, l.tourLanguageBody),
      TourStop.welcome => (
        l.tourWelcomeTitle(name.isEmpty ? l.memberFallbackName : name),
        l.tourWelcomeBody,
      ),
      TourStop.stage => (l.tourStageTitle, l.tourStageBody),
      TourStop.card => (l.tourCardTitle, l.tourCardBody),
      TourStop.translator => (l.tourTranslatorTitle, l.tourTranslatorBody),
      TourStop.sound => (l.tourSoundTitle, l.tourSoundBody),
      TourStop.enter => (l.tourEnterTitle, l.tourEnterBody),
      TourStop.camera => (l.tourCameraTitle, l.tourCameraBody),
      TourStop.wellness => (l.tourWellnessTitle, l.tourWellnessBody),
      TourStop.vitals => (l.tourVitalsTitle, l.tourVitalsBody),
      TourStop.behaviour => (l.tourBehaviourTitle, l.tourBehaviourBody),
      TourStop.reportsTab => (l.tourReportsTabTitle, l.tourReportsTabBody),
      TourStop.mean => (l.tourMeanTitle, l.tourMeanBody),
      TourStop.calendar => (l.tourCalendarTitle, l.tourCalendarBody),
      TourStop.feed => (l.tourFeedTitle, l.tourFeedBody),
      TourStop.reportDay => (l.tourReportDayTitle, l.tourReportDayBody),
      TourStop.reportVitality => (
        l.tourReportVitalityTitle,
        l.tourReportVitalityBody,
      ),
      TourStop.reportPillars => (
        l.tourReportPillarsTitle,
        l.tourReportPillarsBody,
      ),
      TourStop.reportMoments => (
        l.tourReportMomentsTitle,
        l.tourReportMomentsBody,
      ),
      TourStop.reportShare => (l.tourReportShareTitle, l.tourReportShareBody),
      TourStop.reportBack => (l.tourReportBackTitle, l.tourReportBackBody),
      TourStop.homeTab => (l.tourHomeTabTitle, l.tourHomeTabBody),
      TourStop.menu => (l.tourMenuTitle, l.tourMenuBody),
      // The menu's own words for its rows.
      TourStop.drawerProfile => (l.drawerProfile, l.tourDrawerProfileBody),
      TourStop.drawerLanguage => (l.drawerLanguage, l.tourDrawerLanguageBody),
      TourStop.drawerAppearance => (
        l.drawerAppearance,
        l.tourDrawerAppearanceBody,
      ),
      TourStop.drawerSupport => (l.drawerSupport, l.tourDrawerSupportBody),
      TourStop.drawerPrivacy => (l.drawerPrivacy, l.tourDrawerPrivacyBody),
      TourStop.drawerAcademy => (l.drawerAcademy, l.tourDrawerAcademyBody),
      TourStop.drawerLogOut => (l.drawerLogOut, l.tourDrawerLogOutBody),
      TourStop.finish => (l.tourFinishTitle, l.tourFinishBody),
    };
  }
}

/// What the member must do to carry on, in the tour's gold.
/// A stop's mark: its icon, or the stable glyph drawn for it.
class TourStopMark extends StatelessWidget {
  const TourStopMark({
    super.key,
    required this.stop,
    required this.size,
    required this.color,
  });

  final TourStop stop;
  final double size;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return switch (stop.glyph) {
      TourGlyph.horse => HorseGlyph(
        pose: HorsePose.standing,
        size: size,
        color: color,
      ),
      TourGlyph.horseLying => HorseGlyph(
        pose: HorsePose.lyingDown,
        size: size,
        color: color,
      ),
      TourGlyph.horseNeighing => HorseGlyph(
        pose: HorsePose.standing,
        size: size,
        color: color,
        neighing: true,
      ),
      TourGlyph.horseshoe => HorseshoeGlyph(
        filled: true,
        size: size,
        color: color,
      ),
      // Icons sit a touch inside their box; drawn marks fill theirs.
      null => Icon(stop.icon, size: size - 4, color: color),
    };
  }
}

class TourPrompt extends StatelessWidget {
  const TourPrompt({super.key, required this.icon, required this.text});

  final IconData icon;
  final String text;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Icon(icon, size: 16, color: AppColors.action),
        const SizedBox(width: 8),
        Expanded(
          child: Text(
            text,
            style: TextStyle(
              fontFamily: AppFonts.sans,
              fontSize: 13,
              fontWeight: FontWeight.w700,
              color: AppColors.primary,
            ),
          ),
        ),
      ],
    );
  }
}

class TourPrimaryButton extends StatelessWidget {
  const TourPrimaryButton({
    super.key,
    required this.label,
    required this.onTap,
  });

  final String label;

  /// Null while the way on is locked: the button shows, greyed, with a
  /// padlock, and does nothing.
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final enabled = onTap != null;
    final ink = enabled ? AppColors.onAction : AppColors.onSurfaceVariant;
    return Tappable(
      label: label,
      onTap: onTap,
      child: Container(
        height: 42,
        padding: const EdgeInsets.symmetric(horizontal: 18),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(21),
          // The flat gold of OPEN DASHBOARD.
          color: enabled ? AppColors.action : AppColors.surfaceContainerHigh,
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              label,
              style: TextStyle(
                fontFamily: AppFonts.sans,
                fontSize: 13,
                fontWeight: FontWeight.w800,
                letterSpacing: tracking(1.4),
                color: ink,
              ),
            ),
            const SizedBox(width: 8),
            Icon(
              enabled ? Icons.arrow_forward : Icons.lock_outline,
              size: 18,
              color: ink,
            ),
          ],
        ),
      ),
    );
  }
}
