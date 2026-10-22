// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for English (`en`).
class AppLocalizationsEn extends AppLocalizations {
  AppLocalizationsEn([String locale = 'en']) : super(locale);

  @override
  String get appTitle => 'HCS';

  @override
  String get signedOutByHcs =>
      'HCS has signed you out. Sign in again to continue.';

  @override
  String get tryAgain => 'TRY AGAIN';

  @override
  String get retry => 'RETRY';

  @override
  String notUpToDate(String reason) {
    return 'Not up to date. $reason';
  }

  @override
  String get menu => 'Menu';

  @override
  String get close => 'Close';

  @override
  String get errorWrongCredentials =>
      'That email and password do not match a member.';

  @override
  String get errorBadEmail => 'Enter the email address HCS has on file.';

  @override
  String get errorTooManyAttempts =>
      'Too many attempts. Wait a minute and try again.';

  @override
  String get errorUnreachable =>
      'Cannot reach the stable. Check your connection.';

  @override
  String get errorHorseGone => 'This horse is no longer in your stable.';

  @override
  String get errorUnknown => 'Something went wrong at the stable. Try again.';

  @override
  String errorNoApp(String target) {
    return 'No app on this phone could open $target.';
  }

  @override
  String get loginEmailLabel => 'EMAIL';

  @override
  String get loginEmailHint => 'Enter your email';

  @override
  String get loginEmailMissing => 'Enter your email address.';

  @override
  String get loginPasswordLabel => 'PASSWORD';

  @override
  String get loginPasswordHint => 'Enter your password';

  @override
  String get loginPasswordMissing => 'Enter your password.';

  @override
  String get rememberMe => 'Remember me';

  @override
  String get forgotPassword => 'Forgot password?';

  @override
  String get signIn => 'SIGN IN';

  @override
  String get signingIn => 'SIGNING IN…';

  @override
  String get showPassword => 'Show password';

  @override
  String get hidePassword => 'Hide password';

  @override
  String get forgotTitle => 'Forgot your password?';

  @override
  String get forgotMessage =>
      'Passwords are reset by the HCS team. Ask them for a new one, then sign in with it here.';

  @override
  String get forgotEmailSubject => 'Password reset';

  @override
  String get requestAccess => 'REQUEST ACCESS';

  @override
  String get membershipTitle => 'Become a member';

  @override
  String get membershipMessage =>
      'Membership is arranged by the HCS team. Get in touch and they will set up your account and give you your sign-in details.';

  @override
  String get membershipEmailSubject => 'Membership enquiry';

  @override
  String get callOffice => 'Call HCS';

  @override
  String get emailOffice => 'Email HCS';

  @override
  String get drawerProfile => 'Profile';

  @override
  String get drawerLanguage => 'Language';

  @override
  String get drawerPrivacy => 'Privacy policy';

  @override
  String get drawerLogOut => 'Log out';

  @override
  String get logOutTitle => 'Leave the stable?';

  @override
  String get logOutMessage =>
      'You will need to sign in again to see your horses.';

  @override
  String get stay => 'Stay';

  @override
  String appVersion(String version, String build) {
    return 'VERSION $version ($build)';
  }

  @override
  String get profileName => 'Name';

  @override
  String get profileSignedInAs => 'Signed in as';

  @override
  String get profileMembership => 'Membership';

  @override
  String get rolePrivateMember => 'Private member';

  @override
  String get roleHcsAdmin => 'HCS admin';

  @override
  String get memberFallbackName => 'Member';

  @override
  String get languageSheetTitle => 'Language';

  @override
  String languageChangeFailed(String reason) {
    return 'Could not switch the language. $reason';
  }

  @override
  String get drawerAppearance => 'Appearance';

  @override
  String get appearanceSheetTitle => 'Appearance';

  @override
  String get themeDark => 'Dark';

  @override
  String get themeLight => 'Light';

  @override
  String get themeSystem => 'Match phone';

  @override
  String get horsesStillLoading => 'Your horses are still loading.';

  @override
  String get noHorsesInStable => 'There are no horses in your stable yet.';

  @override
  String get cantReachHcs => 'Can\'t reach HCS';

  @override
  String get loadingHorses => 'Loading your horses';

  @override
  String get fetchingHorses => 'Fetching your horses from HCS.';

  @override
  String get emptyChip => 'EMPTY';

  @override
  String get noHorsesTitle => 'No horses yet';

  @override
  String get noHorsesMessage =>
      'The yard is bedded down and waiting. Your horses appear here as soon as HCS assigns them to you.';

  @override
  String get soundOff => 'Turn sound off';

  @override
  String get soundOn => 'Turn sound on';

  @override
  String get previousHorse => 'Previous horse';

  @override
  String get nextHorse => 'Next horse';

  @override
  String get openDashboard => 'OPEN DASHBOARD';

  @override
  String yourHorses(int count) {
    return 'Your horses ($count)';
  }

  @override
  String horseOfCount(int index, int count) {
    return 'Horse $index of $count. Show all horses';
  }

  @override
  String get tipDrag => 'Drag to look around the stall';

  @override
  String get tipPinch => 'Pinch to move closer';

  @override
  String get tipTapHorse => 'Tap your horse to say hello';

  @override
  String get tipChangeHorse => 'Swipe the card or tap the dots to change horse';

  @override
  String get gotIt => 'GOT IT';

  @override
  String get translatorLabel => 'Horse translator, just for fun';

  @override
  String get translatorQuiet =>
      'Tap your horse to hear what it might be saying.';

  @override
  String translatorHistoryTitle(String name) {
    return 'What $name might be saying';
  }

  @override
  String get translatorHistoryEmpty =>
      'Nothing yet — let the greeting play out, give the horse a nudge, or push your luck and see what it has to say.';

  @override
  String get translatorDisclaimer =>
      'Just for fun: playful guesses, not health information.';

  @override
  String get loadingStable => 'LOADING THE STABLE';

  @override
  String get stableLoadFailed =>
      'The 3D stable could not be shown on this phone. Your horses are still below.';

  @override
  String get tabReports => 'Reports';

  @override
  String get tabHome => 'Home';

  @override
  String get tabDashboard => 'Dashboard';

  @override
  String get tabReportsSemantic => 'Reports tab';

  @override
  String get tabHomeSemantic => 'Home tab';

  @override
  String get tabDashboardSemantic => 'Dashboard tab';

  @override
  String bayPlate(String code) {
    return 'BAY $code';
  }

  @override
  String get noStall => 'NO STALL';

  @override
  String get postureStanding => 'Standing';

  @override
  String get postureRolling => 'Rolling';

  @override
  String get postureLyingDown => 'Lying down';

  @override
  String get timelineOut => 'Out';

  @override
  String get timelineIn => 'In';

  @override
  String get timelineDrinking => 'Drinking';

  @override
  String get timelineEating => 'Eating';

  @override
  String get liveStanding => 'Resting upright';

  @override
  String get liveRolling => 'Rolling';

  @override
  String get liveLyingDown => 'Resting';

  @override
  String get liveWatching => 'Watching';

  @override
  String durationHoursMinutes(int hours, int minutes) {
    return '${hours}h ${minutes}m';
  }

  @override
  String durationHours(int hours) {
    return '${hours}h';
  }

  @override
  String durationMinutes(int minutes) {
    return '${minutes}m';
  }

  @override
  String durationMinutesSeconds(int minutes, int seconds) {
    return '${minutes}m ${seconds}s';
  }

  @override
  String durationSeconds(int seconds) {
    return '${seconds}s';
  }

  @override
  String hoursValue(String hours) {
    return '${hours}h';
  }

  @override
  String get unitHours => 'h';

  @override
  String get sectionVitality => 'Vitality';

  @override
  String get sectionBehaviour => 'Behaviour Timeline';

  @override
  String get score => 'SCORE';

  @override
  String get vitalHydration => 'Hydration';

  @override
  String get vitalNutrition => 'Nutrition';

  @override
  String get vitalActivity => 'Activity';

  @override
  String get vitalCare => 'Daily Care';

  @override
  String get vitalWater => 'Water';

  @override
  String vitalOpenDetails(String vital, String value) {
    return '$vital: $value. Open details';
  }

  @override
  String careDone(int done, int scheduled) {
    return '$done/$scheduled Done';
  }

  @override
  String get behaviourEmpty =>
      'The stall camera has not seen this horse yet today.';

  @override
  String behaviourNow(String time) {
    return '$time · Now';
  }

  @override
  String get liveCamera => 'Live stall camera';

  @override
  String get fullScreen => 'Full screen';

  @override
  String get cameraDefault => 'CAM 01';

  @override
  String get badgeLive => 'LIVE';

  @override
  String get badgeNoCamera => 'NO CAMERA';

  @override
  String get badgeOffline => 'OFFLINE';

  @override
  String get badgeConnecting => 'CONNECTING';

  @override
  String get badgeSample => 'SAMPLE IMAGE';

  @override
  String sampleImageOf(String title) {
    return 'Sample image, not footage of $title';
  }

  @override
  String get hydrationTitle => 'Hydration';

  @override
  String get hydrationDescription =>
      'Daily drinking time and number of drinking events at the automatic waterer.';

  @override
  String get drinkingTime => 'Drinking time';

  @override
  String get drinksNone => 'No drinking recorded yet today.';

  @override
  String get frequency => 'Frequency';

  @override
  String drinkingEvents(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count Drinking Events',
      one: '1 Drinking Event',
    );
    return '$_temp0';
  }

  @override
  String get nutritionTitle => 'Nutrition Intake';

  @override
  String get nutritionDescription =>
      'Daily eating time and number of eating events at the feeder.';

  @override
  String get eatingTime => 'Eating time';

  @override
  String eatingEvents(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count Eating Events',
      one: '1 Eating Event',
    );
    return '$_temp0';
  }

  @override
  String get feedsNone => 'No eating recorded yet today.';

  @override
  String get activityTitle => 'Activity & Movement';

  @override
  String get activityDescription =>
      'Any movement the horse makes outside its stall (box).';

  @override
  String get goalWhy => 'Why this goal?';

  @override
  String goalWhyTitle(String hours) {
    return 'Why $hours hours?';
  }

  @override
  String goalWhyBody(String hours) {
    return 'The goal is to give horses daily freedom to move, graze and socialize, supporting their physical and mental well-being and reducing the risks of prolonged confinement. $hours hours is a proposed stable-management target, not a scientifically established minimum.';
  }

  @override
  String get goalSources => 'Sources';

  @override
  String get sourceBhs => 'Daily turnout and social contact.';

  @override
  String get sourceRspcaUk => 'Daily exercise and access to a paddock.';

  @override
  String get sourceRspcaAuExercise =>
      'Movement supports circulation and helps prevent fluid buildup in the legs.';

  @override
  String get sourceRspcaAuStabling =>
      'Prolonged confinement restricts movement, grazing and social interaction.';

  @override
  String goalValue(String value) {
    return 'Goal $value';
  }

  @override
  String goalWhyMinutesTitle(String minutes) {
    return 'Why $minutes minutes?';
  }

  @override
  String drinkingGoalBody(String minutes) {
    return 'Horses drink in short bouts: studies of stabled horses measured 2 to 21 drinks a day, of 10 to 60 seconds each, which comes to anywhere from under a minute to about 18 minutes a day. $minutes minutes sits within that range. How long a horse drinks also depends on its waterer, so $minutes minutes is a proposed stable-management target, not a scientifically established minimum. What a horse needs is about 5 litres of water per 100 kg of body weight a day at rest, and more in heat, at work or when nursing.';
  }

  @override
  String eatingGoalBody(String hours) {
    return '$hours hours is the minimum daily eating time for a stabled horse: in a 2024 study, stabled horses took 5.1 to 6.1 hours a day to eat their daily forage ration, depending on how it was fed. Horses on tightly rationed hay often eat for less, about 2.5 to 4 hours a day, while horses with free access to hay eat for about 12 hours, so more than $hours hours is better. The time counts while the horse\'s head is at the feeder area drawn on the camera.';
  }

  @override
  String get sourceNymanDahlborn =>
      'Stabled horses drank 16 to 21 times a day, 10 to 52 seconds each; the waterer changed how long and how much they drank.';

  @override
  String get sourceMcDonnell =>
      'Stabled horses drank 2 to 8 times a day, 10 to 60 seconds each.';

  @override
  String get sourceWaterNeed =>
      'Review of the research: about 5 litres per 100 kg of body weight a day at rest (NRC 2007).';

  @override
  String get sourceRagnarsson =>
      'Stabled horses took 5.1 to 6.1 hours a day to eat their forage ration (81 to 96 minutes per kg of dry matter).';

  @override
  String get sourceAuer =>
      'Review of 24-hour time budgets: stabled horses on restricted rations ate for 10 to 16% of the day (2.4 to 3.8 hours); with free access to hay, up to 64%.';

  @override
  String get sourceFreeHay =>
      'Review of the research: stabled horses with free access to hay eat about 12 hours a day (Ralston 1986).';

  @override
  String get outingTitle => 'Out of the stall';

  @override
  String get outingLeaving => 'Leaving';

  @override
  String get outingBack => 'Coming back';

  @override
  String get outingNoVideo => 'No video';

  @override
  String get outingStillOut => 'Still out';

  @override
  String get outingsNone => 'The horse hasn\'t left its stall yet today.';

  @override
  String get activeTime => 'Active time';

  @override
  String hoursTotal(String hours) {
    return '$hours Hours';
  }

  @override
  String goalHours(String hours) {
    return 'Goal ${hours}h';
  }

  @override
  String get goalMet => 'Met';

  @override
  String get goalNotYet => 'Not yet';

  @override
  String get careTitle => 'Daily Care';

  @override
  String get careDescription =>
      'Each groom visit to the box, recorded from entry to exit.';

  @override
  String get careNone => 'No groom visits recorded yet today.';

  @override
  String get boxEntries => 'Box entries';

  @override
  String careOf(int done, int scheduled) {
    return '$done of $scheduled Done';
  }

  @override
  String get timeInBox => 'Time in box';

  @override
  String get verified => 'Verified';

  @override
  String get openReportByDate => 'Open a report by date';

  @override
  String get noReports => 'No reports yet';

  @override
  String dayMean(int days) {
    return '$days-DAY MEAN';
  }

  @override
  String get today => 'Today';

  @override
  String reportRowSemantics(String date, String title, String percent) {
    return '$date: $title, $percent. Open report';
  }

  @override
  String get pickReportHelp => 'Open a report';

  @override
  String get pickReportConfirm => 'Open';

  @override
  String get backToReports => 'Back to the reports';

  @override
  String get vitality => 'VITALITY';

  @override
  String reportSentence(String name, String mood, String when) {
    return '\"$name was $mood $when.\"';
  }

  @override
  String get whenToday => 'today';

  @override
  String get whenYesterday => 'yesterday';

  @override
  String whenOn(String day) {
    return 'on $day';
  }

  @override
  String get pillarHydration => 'Hydration';

  @override
  String get pillarNutrition => 'Nutrition';

  @override
  String get pillarMovement => 'Movement';

  @override
  String get pillarCare => 'Care';

  @override
  String get movementActive => 'Active';

  @override
  String get movementSteady => 'Steady';

  @override
  String get movementRested => 'Rested';

  @override
  String careVisits(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'Visits',
      one: 'Visit',
    );
    return '$_temp0';
  }

  @override
  String drinksCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count drinks',
      one: '1 drink',
    );
    return '$_temp0';
  }

  @override
  String mealsCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count times',
      one: '1 time',
    );
    return '$_temp0';
  }

  @override
  String get reportVideos => 'VIDEOS';

  @override
  String videosCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count VIDEOS',
      one: '1 VIDEO',
    );
    return '$_temp0';
  }

  @override
  String get videosNone => 'No videos kept for this day.';

  @override
  String get videoCare => 'Groom visit';

  @override
  String get videoGroupOutings => 'Out of the stall';

  @override
  String get videoOut => 'Left the stall';

  @override
  String get videoIn => 'Back in the stall';

  @override
  String get copyLink => 'Copy link';

  @override
  String get linkCopied => 'Link copied';

  @override
  String get watchVideo => 'Watch video';

  @override
  String get narrativeRestlessTitle => 'Restless & Rolling';

  @override
  String get narrativeRestlessMood => 'restless, with more rolling than usual';

  @override
  String get narrativeLightOnWaterTitle => 'Light on Water';

  @override
  String get narrativeLightOnWaterMood => 'a little light on water';

  @override
  String get narrativeOffFeedTitle => 'Off the Feed';

  @override
  String get narrativeOffFeedMood => 'picky at the manger';

  @override
  String get narrativeNoCareTitle => 'No Groom Visit';

  @override
  String get narrativeNoCareMood => 'without a groom visit';

  @override
  String get narrativeLongOutingTitle => 'Long Day Outside';

  @override
  String get narrativeLongOutingMood => 'out of the stall for much of the day';

  @override
  String get narrativeHighEnergyTitle => 'Active Day';

  @override
  String get narrativeHighEnergyMood => 'active and on the move';

  @override
  String get narrativeDeepRestTitle => 'Deep Rest & Cadence';

  @override
  String get narrativeDeepRestMood => 'deeply rested and quiet in the box';

  @override
  String get narrativeVibrantTitle => 'Vibrant & Calm';

  @override
  String get narrativeVibrantMood => 'vibrant, calm, and in peak form';

  @override
  String get narrativeSettledTitle => 'Settled & Steady';

  @override
  String get narrativeSettledMood => 'settled, steady and content';

  @override
  String get narrativeQuietTitle => 'A Quieter Day';

  @override
  String get narrativeQuietMood => 'quieter than usual';

  @override
  String get narrativeUnseenTitle => 'Out of Sight';

  @override
  String get narrativeUnseenMood => 'out of the stall camera\'s sight';

  @override
  String get drawerAcademy => 'Academy';

  @override
  String get academyTitle => 'HCS Academy';

  @override
  String tourStepOf(int index, int count) {
    return 'STEP $index OF $count';
  }

  @override
  String get tourStart => 'LET\'S GO';

  @override
  String get tourNext => 'NEXT';

  @override
  String get tourBack => 'Back';

  @override
  String get tourFinish => 'FINISH';

  @override
  String get tourShowMe => 'SHOW ME';

  @override
  String get tourEnd => 'End the tour';

  @override
  String get tourDoIt => 'Tap the highlighted button to carry on';

  @override
  String tourWelcomeTitle(String name) {
    return 'Welcome, $name';
  }

  @override
  String get tourWelcomeBody =>
      'Let\'s walk through your stable together, one part at a time. It takes about a minute, and you can end the tour whenever you like.';

  @override
  String get tourStageTitle => 'Your stable yard';

  @override
  String get tourStageBody =>
      'Your horse, live in 3D in its own bay. Drag to look around and pinch to move closer. Now say hello to your horse, right on it:';

  @override
  String get tourTapOnce => 'Tap your horse once';

  @override
  String get tourTapOnceResult => 'It tosses its head';

  @override
  String get tourTapTwice => 'Tap your horse twice, quickly';

  @override
  String get tourTapTwiceResult => 'It rears up on its hind legs';

  @override
  String get tourPracticeDone =>
      'Well done! That\'s how your horse answers you.';

  @override
  String get tourPracticeLocked => 'Make your horse do both to carry on';

  @override
  String get tourCardTitle => 'Your horse\'s card';

  @override
  String get tourCardBody =>
      'Who is in front, and which bay they are in. With more than one horse, swipe the card or tap the dots to change horse.';

  @override
  String get tourTranslatorTitle => 'The horse translator';

  @override
  String get tourTranslatorBody =>
      'When your horse neighs, this box guesses what it might be saying. It is just for fun, never health advice. Tap it to read everything it has said.';

  @override
  String get tourSoundTitle => 'Stable sounds';

  @override
  String get tourSoundBody =>
      'Turn the yard\'s sound on or off here. Your choice is remembered.';

  @override
  String get tourEnterTitle => 'Step into the stall';

  @override
  String get tourEnterBody =>
      'Tap OPEN DASHBOARD to see how your horse is doing today.';

  @override
  String get tourCameraTitle => 'Live stall camera';

  @override
  String get tourCameraBody =>
      'Watch your horse right now. Tap full screen for a closer look. The badge tells you whether the feed is live, connecting or offline.';

  @override
  String get tourWellnessTitle => 'Today\'s vitality';

  @override
  String get tourWellnessBody =>
      'One score for the whole day, built from hydration, nutrition, activity and care. A glance here each day tells you how your horse is.';

  @override
  String get tourVitalsTitle => 'The four vitals';

  @override
  String get tourVitalsBody =>
      'Each ring is one part of the day. Tap any of them for its full log: every drink, every feed and every visit, with the time it happened.';

  @override
  String get tourBehaviourTitle => 'Behaviour timeline';

  @override
  String get tourBehaviourBody =>
      'What your horse has done today, from midnight: standing, lying down, rolling, out of the stall, drinking and eating. The lit circle is what it is doing now. More rolling than usual is worth a word with the HCS team.';

  @override
  String get tourReportsTabTitle => 'Daily reports';

  @override
  String get tourReportsTabBody =>
      'Tap the reports tab to look back over the past days.';

  @override
  String get tourMeanTitle => 'The days at a glance';

  @override
  String get tourMeanBody =>
      'Vitality over the last few days, with their mean. A day well below the mean is the one to read in full.';

  @override
  String get tourCalendarTitle => 'Any day you want';

  @override
  String get tourCalendarBody =>
      'Open the report for any date from the calendar.';

  @override
  String get tourFeedTitle => 'Open a report';

  @override
  String get tourFeedBody =>
      'Every day is written up as a report. Tap the newest one to see how a report is laid out.';

  @override
  String get tourHomeTabTitle => 'Back to the stable';

  @override
  String get tourHomeTabBody =>
      'Tap home to return to your yard. This bar takes you between the reports, the stable and the dashboard from anywhere.';

  @override
  String get tourMenuTitle => 'Open the menu';

  @override
  String get tourMenuBody =>
      'Everything about you and the app lives in the menu. Tap it to look inside.';

  @override
  String get tourFinishTitle => 'You\'re all set';

  @override
  String get tourFinishBody =>
      'That\'s everything. Close the menu whenever you\'re ready, and enjoy your time with your horses.';

  @override
  String get tourLanguageTitle => 'Choose your language';

  @override
  String get tourLanguageBody =>
      'The tour, and the app after it, will be in the language you pick. You can change it at any time from the menu.';

  @override
  String get tourReportDayTitle => 'A report for every day';

  @override
  String get tourReportDayBody =>
      'Each report covers one whole day, named here at the top. It is written up at the end of the day, at 12:00 midnight, and you get a notification as soon as it is ready.';

  @override
  String get tourReportVitalityTitle => 'The day\'s vitality';

  @override
  String get tourReportVitalityBody =>
      'The day\'s score in one ring, with a sentence on how your horse was.';

  @override
  String get tourReportPillarsTitle => 'The four pillars';

  @override
  String get tourReportPillarsBody =>
      'How much your horse drank and ate, how long it moved and how many care visits it had, each with how the day went against its goal.';

  @override
  String get tourReportMomentsTitle => 'Videos';

  @override
  String get tourReportMomentsBody =>
      'Every drink, meal, groom visit and outing the camera recorded that day. Tap one to watch it; each has a link anyone can open to see just that video.';

  @override
  String get tourReportBackTitle => 'Back to the reports';

  @override
  String get tourReportBackBody => 'Tap back to return to the list of reports.';

  @override
  String get tourDrawerProfileBody =>
      'Your name, the email you sign in with, and your membership.';

  @override
  String get tourDrawerAcademyBody =>
      'This tour. Open it again whenever you want a refresher.';

  @override
  String get tourDrawerLanguageBody =>
      'Switch the app\'s language whenever you like.';

  @override
  String get tourDrawerAppearanceBody => 'Dark, light, or match your phone.';

  @override
  String get tourDrawerPrivacyBody => 'How HCS looks after your information.';

  @override
  String get tourDrawerLogOutBody =>
      'Signs you out on this phone. You will need your email and password to come back in.';

  @override
  String get reportShare => 'Share or download';

  @override
  String get reportSharePdf => 'Share as PDF';

  @override
  String get reportSharePdfDetail =>
      'Send it by WhatsApp, email or any other app';

  @override
  String get reportSavePdf => 'Download or print';

  @override
  String get reportSavePdfDetail => 'Save the PDF to your phone, or print it';

  @override
  String get reportPdfFailed =>
      'Could not prepare the report\'s PDF. Try again.';

  @override
  String get reportPdfTitle => 'Daily report';

  @override
  String reportPdfPrepared(String when) {
    return 'Prepared by HCS on $when';
  }

  @override
  String get tourReportShareTitle => 'Share or download';

  @override
  String get tourReportShareBody =>
      'Send this report as a PDF to your vet or trainer, save it to your phone, or print it.';

  @override
  String get watchRecording => 'Watch recording';

  @override
  String get playRecording => 'Play';

  @override
  String get pauseRecording => 'Pause';

  @override
  String get drawerSupport => 'Support';

  @override
  String get tourDrawerSupportBody =>
      'Chat with HCS support about anything to do with your horses, your membership or the app. The team answers right here.';

  @override
  String get supportTitle => 'HCS Support';

  @override
  String get supportTyping => 'typing…';

  @override
  String get supportTypingLabel => 'HCS Support is typing';

  @override
  String get supportEmpty =>
      'How can we help? Write to HCS support about your horses, your membership or the app, and the team will answer here.';

  @override
  String get supportHint => 'Message';

  @override
  String get supportSend => 'Send';

  @override
  String get supportSendFailed => 'Your message could not be sent. Try again.';

  @override
  String get supportYou => 'You';

  @override
  String get supportYesterday => 'Yesterday';

  @override
  String get supportReply => 'Reply';

  @override
  String get supportCopy => 'Copy';

  @override
  String get supportCopied => 'Message copied';

  @override
  String get supportCancelReply => 'Cancel reply';

  @override
  String get supportRetry => 'Try again';

  @override
  String get supportDelete => 'Delete';

  @override
  String get supportReactFailed =>
      'Your reaction could not be saved. Try again.';

  @override
  String get supportStatusSending => 'Sending';

  @override
  String get supportStatusSent => 'Sent';

  @override
  String get supportStatusDelivered => 'Delivered';

  @override
  String get supportStatusSeen => 'Seen';

  @override
  String get supportStatusFailed => 'Not sent. Tap to try again.';

  @override
  String supportReactWith(String emoji) {
    return 'React with $emoji';
  }

  @override
  String get supportChannel => 'Messages from HCS Support';

  @override
  String supportUnread(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count unread messages from HCS Support',
      one: '1 unread message from HCS Support',
    );
    return '$_temp0';
  }
}
