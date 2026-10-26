import 'package:flutter/material.dart';

import '../data/api/api_errors.dart';
import '../models/app_language.dart';
import '../models/horse.dart';
import '../models/horse_day.dart';
import '../models/horse_report.dart';
import '../models/member.dart';
import '../services/auth_service.dart';
import 'app_localizations.dart';

export 'app_localizations.dart';

/// The app's words in the language it is showing, from any widget's context.
extension AppLocalizationsContext on BuildContext {
  AppLocalizations get l10n => AppLocalizations.of(this);

  /// The language tag dates are formatted for, e.g. `ar`.
  String get localeTag => Localizations.localeOf(this).toLanguageTag();

  /// The language the app is showing.
  AppLanguage get appLanguage =>
      AppLanguage.fromCode(Localizations.localeOf(this).languageCode) ??
      AppLanguage.english;
}

// What the models hold, in words. The models carry no words of their own, so
// that nothing English reaches a screen in Arabic or Hebrew.

extension HorsePlate on Horse {
  /// Where the horse is, as it is painted on a stable door: `BAY 05`.
  String plate(AppLocalizations l) => switch (stallCode) {
    null => l.noStall,
    final code => l.bayPlate(code.toUpperCase()),
  };
}

extension PostureKindLabel on PostureKind {
  /// The posture on the behaviour timeline.
  String label(AppLocalizations l) => switch (this) {
    PostureKind.standing => l.postureStanding,
    PostureKind.rolling => l.postureRolling,
    PostureKind.lyingDown => l.postureLyingDown,
  };

  /// How the live feed describes a horse in this posture right now.
  String liveLabel(AppLocalizations l) => switch (this) {
    PostureKind.standing => l.liveStanding,
    PostureKind.rolling => l.liveRolling,
    PostureKind.lyingDown => l.liveLyingDown,
  };
}

extension BehaviourKindLabel on BehaviourKind {
  /// The spell on the behaviour timeline.
  String label(AppLocalizations l) => switch (this) {
    BehaviourKind.standing => l.postureStanding,
    BehaviourKind.rolling => l.postureRolling,
    BehaviourKind.lyingDown => l.postureLyingDown,
    BehaviourKind.out => l.timelineOut,
    BehaviourKind.back => l.timelineIn,
    BehaviourKind.drinking => l.timelineDrinking,
    BehaviourKind.eating => l.timelineEating,
  };
}

extension ReportVideoKindLabel on ReportVideoKind {
  /// What the video shows, in the report's list.
  String label(AppLocalizations l) => switch (this) {
    ReportVideoKind.drinking => l.timelineDrinking,
    ReportVideoKind.eating => l.timelineEating,
    ReportVideoKind.care => l.videoCare,
    ReportVideoKind.out => l.videoOut,
    ReportVideoKind.back => l.videoIn,
  };
}

/// The groups a report's videos are filed under, in the order shown: what
/// each is called and the kinds of video in it.
List<(String, Set<ReportVideoKind>)> videoGroups(AppLocalizations l) => [
  (l.pillarHydration, {ReportVideoKind.drinking}),
  (l.pillarNutrition, {ReportVideoKind.eating}),
  (l.videoGroupOutings, {ReportVideoKind.out, ReportVideoKind.back}),
  (l.pillarCare, {ReportVideoKind.care}),
];

/// [videos] filed under [videoGroups], leaving out the groups with none.
List<(String, List<ReportVideo>)> groupVideos(
  AppLocalizations l,
  List<ReportVideo> videos,
) => [
  for (final (title, kinds) in videoGroups(l))
    (
      title,
      [
        for (final v in videos)
          if (kinds.contains(v.kind)) v,
      ],
    ),
].where((group) => group.$2.isNotEmpty).toList();

/// `8m 47s` under an hour, `28m` on the minute, `1h 2m` from an hour on.
String spanLabel(AppLocalizations l, int seconds) =>
    seconds < 3600 && seconds % 60 != 0
    ? secondsLabel(l, seconds)
    : minutesLabel(l, (seconds / 60).round());

extension ThemeModeLabel on ThemeMode {
  /// The appearance, as the menu offers it.
  String label(AppLocalizations l) => switch (this) {
    ThemeMode.dark => l.themeDark,
    ThemeMode.light => l.themeLight,
    ThemeMode.system => l.themeSystem,
  };

  /// Beside its name in the appearance menu.
  IconData get icon => switch (this) {
    ThemeMode.dark => Icons.dark_mode_outlined,
    ThemeMode.light => Icons.light_mode_outlined,
    ThemeMode.system => Icons.brightness_auto_outlined,
  };
}

extension MemberRoleLabel on MemberRole {
  /// What the profile says the member is.
  String label(AppLocalizations l) => switch (this) {
    MemberRole.member => l.rolePrivateMember,
    MemberRole.admin => l.roleHcsAdmin,
  };
}

extension MembershipPlanLabel on MembershipPlan {
  /// What the profile says the member has subscribed to.
  String label(AppLocalizations l) => switch (this) {
    MembershipPlan.caring => l.planCaring,
    MembershipPlan.diagnosing => l.planDiagnosing,
  };
}

extension MemberName on Member {
  /// [displayName], or "Member" in the app's language when there is none.
  String nameIn(AppLocalizations l) =>
      displayName.isEmpty ? l.memberFallbackName : displayName;
}

extension AuthFailureMessage on AuthFailure {
  String message(AppLocalizations l) => switch (this) {
    AuthFailure.wrongCredentials => l.errorWrongCredentials,
    AuthFailure.badEmail => l.errorBadEmail,
    AuthFailure.tooManyAttempts => l.errorTooManyAttempts,
    AuthFailure.unreachable => l.errorUnreachable,
    AuthFailure.badCode => l.forgotCodeWrong,
    AuthFailure.unknown => l.errorUnknown,
  };
}

/// Why [error] stopped something loading, in the member's words.
String describeFailure(AppLocalizations l, Object error) =>
    switch (loadProblem(error)) {
      LoadProblem.unreachable => l.errorUnreachable,
      LoadProblem.horseGone => l.errorHorseGone,
      LoadProblem.unknown => l.errorUnknown,
    };

extension ReportWords on DailyReport {
  /// The name of the day: the stock narrative's in the app's language, or
  /// HCS's own words as written.
  String titleIn(AppLocalizations l) => narrative?.title(l) ?? title;

  /// How the horse was, the same way.
  String moodIn(AppLocalizations l) => narrative?.mood(l) ?? mood;

  /// How the day's movement went against its goal: active at the goal,
  /// steady at half of it, rested below that.
  String movementIn(AppLocalizations l) => activeHours >= activeGoalHours
      ? l.movementActive
      : activeHours >= activeGoalHours / 2
      ? l.movementSteady
      : l.movementRested;
}

extension ReportNarrativeWords on ReportNarrative {
  String title(AppLocalizations l) => switch (this) {
    ReportNarrative.unseen => l.narrativeUnseenTitle,
    ReportNarrative.restless => l.narrativeRestlessTitle,
    ReportNarrative.lightOnWater => l.narrativeLightOnWaterTitle,
    ReportNarrative.offFeed => l.narrativeOffFeedTitle,
    ReportNarrative.noCare => l.narrativeNoCareTitle,
    ReportNarrative.longOuting => l.narrativeLongOutingTitle,
    ReportNarrative.highEnergy => l.narrativeHighEnergyTitle,
    ReportNarrative.deepRest => l.narrativeDeepRestTitle,
    ReportNarrative.vibrant => l.narrativeVibrantTitle,
    ReportNarrative.settled => l.narrativeSettledTitle,
    ReportNarrative.quiet => l.narrativeQuietTitle,
  };

  String mood(AppLocalizations l) => switch (this) {
    ReportNarrative.unseen => l.narrativeUnseenMood,
    ReportNarrative.restless => l.narrativeRestlessMood,
    ReportNarrative.lightOnWater => l.narrativeLightOnWaterMood,
    ReportNarrative.offFeed => l.narrativeOffFeedMood,
    ReportNarrative.noCare => l.narrativeNoCareMood,
    ReportNarrative.longOuting => l.narrativeLongOutingMood,
    ReportNarrative.highEnergy => l.narrativeHighEnergyMood,
    ReportNarrative.deepRest => l.narrativeDeepRestMood,
    ReportNarrative.vibrant => l.narrativeVibrantMood,
    ReportNarrative.settled => l.narrativeSettledMood,
    ReportNarrative.quiet => l.narrativeQuietMood,
  };
}

/// `100` → `1h 40m`, `8` → `8m`, `150` → `2h 30m`.
String minutesLabel(AppLocalizations l, int minutes) {
  final h = minutes ~/ 60;
  final m = minutes % 60;
  if (h == 0) return l.durationMinutes(m);
  if (m == 0) return l.durationHours(h);
  return l.durationHoursMinutes(h, m);
}

/// `105` → `1m 45s`; under a minute just the seconds: `55` → `55s`.
String secondsLabel(AppLocalizations l, int seconds) => seconds < 60
    ? l.durationSeconds(seconds)
    : l.durationMinutesSeconds(seconds ~/ 60, seconds % 60);
