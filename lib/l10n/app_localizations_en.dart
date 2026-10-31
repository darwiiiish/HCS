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
  String get forgotEmailMessage =>
      'Enter the email address HCS has on file for you and we will send you a 6-digit code.';

  @override
  String get forgotSendCode => 'SEND CODE';

  @override
  String get forgotSending => 'SENDING…';

  @override
  String get forgotCodeTitle => 'Check your email';

  @override
  String forgotCodeMessage(String email) {
    return 'We sent a 6-digit code to $email. It works for 10 minutes.';
  }

  @override
  String get forgotCodeHint => '6-digit code';

  @override
  String get forgotCodeMissing => 'Enter the 6-digit code from the email.';

  @override
  String get forgotCodeWrong => 'That code is wrong or has expired.';

  @override
  String get forgotContinue => 'CONTINUE';

  @override
  String get forgotChecking => 'CHECKING…';

  @override
  String get forgotResend => 'Send a new code';

  @override
  String get forgotResent => 'A new code is on its way.';

  @override
  String get forgotWrongEmail => 'Wrong email?';

  @override
  String get forgotNewTitle => 'Choose a new password';

  @override
  String forgotNewMessage(int count) {
    return 'Use at least $count characters.';
  }

  @override
  String get forgotNewPasswordHint => 'New password';

  @override
  String get forgotConfirmHint => 'Confirm new password';

  @override
  String forgotPasswordShort(int count) {
    return 'Use at least $count characters.';
  }

  @override
  String get forgotPasswordMismatch => 'The two passwords do not match.';

  @override
  String get forgotSave => 'CHANGE PASSWORD';

  @override
  String get forgotSaving => 'SAVING…';

  @override
  String get forgotDoneTitle => 'Password changed';

  @override
  String get forgotDoneMessage => 'You can now sign in with your new password.';

  @override
  String get forgotBackToSignIn => 'BACK TO SIGN IN';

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
  String get accessNameHint => 'Your name';

  @override
  String get accessEmailHint => 'Your email';

  @override
  String get accessMessageHint =>
      'Tell us:\n• How many horses?\n• Do you have cameras in the stable?\n• Is there Wi-Fi / internet?\n• Do the cameras support RTSP?';

  @override
  String get accessNameMissing => 'Enter your name.';

  @override
  String get accessEmailInvalid => 'Enter a valid email address.';

  @override
  String get accessMessageMissing => 'Write a short message.';

  @override
  String get accessSend => 'SEND REQUEST';

  @override
  String get accessSending => 'SENDING…';

  @override
  String get accessSentTitle => 'Request sent';

  @override
  String get accessSentMessage =>
      'Thank you. The HCS team will be in touch with you soon.';

  @override
  String get accessTooMany =>
      'Too many requests from this address. Try again in a few minutes.';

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
  String appVersion(String version) {
    return 'VERSION $version';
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
  String get planCaring => 'Caring Plan';

  @override
  String get planDiagnosing => 'Diagnosing Plan';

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
  String get badgeLive => 'LIVE';

  @override
  String get badgeNoCamera => 'NO CAMERA';

  @override
  String get badgeOffline => 'OFFLINE';

  @override
  String get badgeConnecting => 'CONNECTING';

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
    return 'Horses drink in short bouts of under a minute, several times a day: about $minutes minutes in all. It is a stable-management target, not a scientifically established minimum, as the waterer also affects how long a horse drinks.';
  }

  @override
  String eatingGoalBody(String hours) {
    return 'Stabled horses take 5 to 6 hours a day to eat their forage ration, so $hours hours is the minimum. Horses with free access to hay eat for about 12 hours, so more is better.';
  }

  @override
  String careGoalTitle(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'Why $count visits?',
      one: 'Why 1 visit?',
    );
    return '$_temp0';
  }

  @override
  String careGoalBody(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count care visits a day',
      one: '1 care visit a day',
    );
    return '$_temp0: grooming, feeding rounds and checks by the stable team. It is the plan your stable sets for your horse, and every visit the cameras see counts towards it.';
  }

  @override
  String get sourceGiannone =>
      'The latest study: an AI camera watched a stabled horse for 24 days. It drank in short bouts, mostly between 4 and 10 pm, and its drinking varied from day to day.';

  @override
  String get sourceNymanDahlborn =>
      'Stabled horses drank 16 to 21 times a day, 10 to 52 seconds each.';

  @override
  String get sourceIowaState =>
      'A horse spends 5 to 6 minutes a day drinking, over several visits to the water.';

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
  String get tourSkip => 'Skip';

  @override
  String get tourDoIt => 'Tap the highlighted button';

  @override
  String tourWelcomeTitle(String name) {
    return 'Welcome, $name';
  }

  @override
  String get tourWelcomeBody =>
      'A one-minute walk through your stable. End it any time.';

  @override
  String get tourStageTitle => 'Your stable yard';

  @override
  String get tourStageBody =>
      'Your horse, live in 3D. Drag to look around, pinch to zoom. Try it:';

  @override
  String get tourTapOnce => 'Tap once';

  @override
  String get tourTapOnceResult => 'It tosses its head';

  @override
  String get tourTapTwice => 'Tap twice, quickly';

  @override
  String get tourTapTwiceResult => 'It rears up';

  @override
  String get tourPracticeDone => 'Well done! That\'s how it answers you.';

  @override
  String get tourPracticeLocked => 'Try both to carry on';

  @override
  String get tourCardTitle => 'Horse card';

  @override
  String get tourCardBody => 'Name and bay. Swipe to switch horses.';

  @override
  String get tourTranslatorTitle => 'Horse translator';

  @override
  String get tourTranslatorBody =>
      'A playful guess at each neigh, not health advice. Tap to see them all.';

  @override
  String get tourSoundTitle => 'Stable sounds';

  @override
  String get tourSoundBody => 'Sound on or off. Your choice is saved.';

  @override
  String get tourEnterTitle => 'Open the dashboard';

  @override
  String get tourEnterBody => 'Tap OPEN DASHBOARD to see your horse\'s day.';

  @override
  String get tourCameraTitle => 'Live camera';

  @override
  String get tourCameraBody =>
      'Your horse, right now. Tap full screen to look closer.';

  @override
  String get tourWellnessTitle => 'Today\'s score';

  @override
  String get tourWellnessBody =>
      'Water, feed, movement and care in one number.';

  @override
  String get tourVitalsTitle => 'The four vitals';

  @override
  String get tourVitalsBody =>
      'Tap one to see every event, its video and its goal.';

  @override
  String get tourBehaviourTitle => 'Behaviour timeline';

  @override
  String get tourBehaviourBody =>
      'The day since midnight; the lit circle is now. Rolling more than usual? Tell HCS.';

  @override
  String get tourReportsTabTitle => 'Daily reports';

  @override
  String get tourReportsTabBody => 'Tap the reports icon to look back.';

  @override
  String get tourMeanTitle => '7-day view';

  @override
  String get tourMeanBody => 'The week\'s average. Read any day well below it.';

  @override
  String get tourCalendarTitle => 'Any date';

  @override
  String get tourCalendarBody => 'Pick a day to open its report.';

  @override
  String get tourFeedTitle => 'Open a report';

  @override
  String get tourFeedBody => 'Tap the newest one.';

  @override
  String get tourHomeTabTitle => 'Back to the stable';

  @override
  String get tourHomeTabBody =>
      'Tap the home icon. This bar gets you anywhere.';

  @override
  String get tourMenuTitle => 'The menu';

  @override
  String get tourMenuBody => 'Your account and settings. Tap to open.';

  @override
  String get tourFinishTitle => 'You\'re all set';

  @override
  String get tourFinishBody => 'Enjoy your horses.';

  @override
  String get tourLanguageTitle => 'Choose your language';

  @override
  String get tourLanguageBody =>
      'For the tour and the app. Change it any time in the menu.';

  @override
  String get tourReportDayTitle => 'A report a day';

  @override
  String get tourReportDayBody =>
      'Ready at midnight. You\'ll get a notification.';

  @override
  String get tourReportVitalityTitle => 'The day\'s score';

  @override
  String get tourReportVitalityBody =>
      'One ring and a line on how your horse was.';

  @override
  String get tourReportPillarsTitle => 'The four pillars';

  @override
  String get tourReportPillarsBody =>
      'Water, feed, movement and care, each against its goal.';

  @override
  String get tourReportMomentsTitle => 'Videos';

  @override
  String get tourReportMomentsBody =>
      'Every drink, meal, visit and outing. Tap to watch; each has a link to share.';

  @override
  String get tourReportBackTitle => 'Back to reports';

  @override
  String get tourReportBackBody => 'Tap back.';

  @override
  String get tourDrawerProfileBody => 'Your name, email and membership.';

  @override
  String get tourDrawerAcademyBody => 'Replay this tour any time.';

  @override
  String get tourDrawerLanguageBody => 'Change the app\'s language.';

  @override
  String get tourDrawerAppearanceBody => 'Dark, light, or match your phone.';

  @override
  String get tourDrawerPrivacyBody => 'How HCS protects your data.';

  @override
  String get tourDrawerLogOutBody => 'Sign out on this phone.';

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
      'Send it as a PDF to your vet or trainer, or print it.';

  @override
  String get playRecording => 'Play';

  @override
  String get pauseRecording => 'Pause';

  @override
  String get drawerSupport => 'Support';

  @override
  String get tourDrawerSupportBody => 'Chat with the HCS team, right here.';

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
  String get supportAttach => 'Send a photo or video';

  @override
  String get supportFromLibrary => 'Photo or video from your library';

  @override
  String get supportTakePhoto => 'Take a photo';

  @override
  String get supportPhoto => 'Photo';

  @override
  String get supportVideo => 'Video';

  @override
  String get supportCaptionHint => 'Add a message (optional)';

  @override
  String supportFileTooBig(String size) {
    return 'This is $size. Photos and videos can be up to 5 MB.';
  }

  @override
  String get supportFileNotMedia => 'Only photos and videos can be sent.';

  @override
  String get supportFileUnreadable =>
      'That file could not be opened. Try another.';

  @override
  String get supportPhotoFailed => 'This photo could not be loaded.';

  @override
  String get supportPlayVideo => 'Play the video';

  @override
  String supportReactWith(String emoji) {
    return 'React with $emoji';
  }

  @override
  String get supportChannel => 'Messages from HCS Support';

  @override
  String get horseAlertsChannel => 'Your horse\'s day';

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

  @override
  String get profileDeleteAccount => 'Delete account';

  @override
  String get deleteAccountTitle => 'Delete your account?';

  @override
  String get deleteAccountMessage =>
      'Your account is deleted and you can no longer sign in, and this phone stops getting notifications. Your horses stay in HCS\'s care. HCS keeps your account for 10 days in case you ask to get it back; after that it is deleted permanently. Enter your password to confirm.';

  @override
  String get deleteAccountPassword => 'Password';

  @override
  String get deleteAccountConfirm => 'Delete';

  @override
  String get deleteAccountKeep => 'Keep account';

  @override
  String get deleteAccountWrongPassword => 'That is not your password.';

  @override
  String deleteAccountTriesLeft(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count tries left',
      one: '1 try left',
    );
    return 'That is not your password. $_temp0, then deleting waits an hour.';
  }

  @override
  String deleteAccountLocked(String time) {
    return 'Too many wrong passwords. You can try again in $time.';
  }

  @override
  String get deleteAccountAdmin =>
      'This is an admin account. Admin accounts are deleted from the admin website, not from the app.';

  @override
  String get deleteAccountFailed =>
      'Your account could not be deleted. Check your connection and try again.';

  @override
  String get accountDeleted =>
      'Your account has been deleted. Contact HCS within 10 days to get it back; after that it is deleted permanently.';
}
