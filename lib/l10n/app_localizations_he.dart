// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Hebrew (`he`).
class AppLocalizationsHe extends AppLocalizations {
  AppLocalizationsHe([String locale = 'he']) : super(locale);

  @override
  String get appTitle => 'HCS';

  @override
  String get signedOutByHcs => 'HCS ניתקה אותך מהחשבון. התחבר שוב כדי להמשיך.';

  @override
  String get tryAgain => 'נסה שוב';

  @override
  String get retry => 'נסה שוב';

  @override
  String notUpToDate(String reason) {
    return 'הנתונים אינם מעודכנים. $reason';
  }

  @override
  String get menu => 'תפריט';

  @override
  String get close => 'סגירה';

  @override
  String get errorWrongCredentials => 'האימייל והסיסמה אינם תואמים לאף חבר.';

  @override
  String get errorBadEmail => 'הזן את כתובת האימייל הרשומה ב-HCS.';

  @override
  String get errorTooManyAttempts => 'יותר מדי ניסיונות. המתן דקה ונסה שוב.';

  @override
  String get errorUnreachable => 'אין חיבור לאורווה. בדוק את החיבור שלך.';

  @override
  String get errorHorseGone => 'הסוס הזה כבר לא באורווה שלך.';

  @override
  String get errorUnknown => 'משהו השתבש באורווה. נסה שוב.';

  @override
  String errorNoApp(String target) {
    return 'אין בטלפון הזה אפליקציה שיכולה לפתוח את $target.';
  }

  @override
  String get loginEmailLabel => 'אימייל';

  @override
  String get loginEmailHint => 'הזן את האימייל שלך';

  @override
  String get loginEmailMissing => 'הזן את כתובת האימייל שלך.';

  @override
  String get loginPasswordLabel => 'סיסמה';

  @override
  String get loginPasswordHint => 'הזן את הסיסמה שלך';

  @override
  String get loginPasswordMissing => 'הזן את הסיסמה שלך.';

  @override
  String get rememberMe => 'זכור אותי';

  @override
  String get forgotPassword => 'שכחת סיסמה?';

  @override
  String get signIn => 'התחברות';

  @override
  String get signingIn => 'מתחבר…';

  @override
  String get showPassword => 'הצגת הסיסמה';

  @override
  String get hidePassword => 'הסתרת הסיסמה';

  @override
  String get forgotTitle => 'שכחת את הסיסמה?';

  @override
  String get forgotEmailMessage =>
      'הזן את כתובת האימייל הרשומה ב-HCS ונשלח אליך קוד בן 6 ספרות.';

  @override
  String get forgotSendCode => 'שליחת קוד';

  @override
  String get forgotSending => 'שולח…';

  @override
  String get forgotCodeTitle => 'בדוק את האימייל';

  @override
  String forgotCodeMessage(String email) {
    return 'שלחנו קוד בן 6 ספרות אל $email. הקוד תקף ל-10 דקות.';
  }

  @override
  String get forgotCodeHint => 'קוד בן 6 ספרות';

  @override
  String get forgotCodeMissing => 'הזן את הקוד בן 6 הספרות מההודעה.';

  @override
  String get forgotCodeWrong => 'הקוד שגוי או שפג תוקפו.';

  @override
  String get forgotContinue => 'המשך';

  @override
  String get forgotChecking => 'בודק…';

  @override
  String get forgotResend => 'שליחת קוד חדש';

  @override
  String get forgotResent => 'קוד חדש בדרך אליך.';

  @override
  String get forgotWrongEmail => 'האימייל שגוי?';

  @override
  String get forgotNewTitle => 'בחירת סיסמה חדשה';

  @override
  String forgotNewMessage(int count) {
    return 'השתמש ב-$count תווים לפחות.';
  }

  @override
  String get forgotNewPasswordHint => 'סיסמה חדשה';

  @override
  String get forgotConfirmHint => 'אימות הסיסמה החדשה';

  @override
  String forgotPasswordShort(int count) {
    return 'השתמש ב-$count תווים לפחות.';
  }

  @override
  String get forgotPasswordMismatch => 'שתי הסיסמאות אינן תואמות.';

  @override
  String get forgotSave => 'שינוי סיסמה';

  @override
  String get forgotSaving => 'שומר…';

  @override
  String get forgotDoneTitle => 'הסיסמה שונתה';

  @override
  String get forgotDoneMessage => 'אפשר עכשיו להתחבר עם הסיסמה החדשה.';

  @override
  String get forgotBackToSignIn => 'חזרה להתחברות';

  @override
  String get requestAccess => 'בקשת חברות';

  @override
  String get membershipTitle => 'הצטרפות ל-HCS';

  @override
  String get membershipMessage =>
      'צוות HCS מסדר את החברות. צור קשר והם יפתחו לך חשבון וימסרו לך את פרטי ההתחברות.';

  @override
  String get membershipEmailSubject => 'פנייה בנושא חברות';

  @override
  String get accessNameHint => 'שמך';

  @override
  String get accessEmailHint => 'האימייל שלך';

  @override
  String get accessMessageHint =>
      'ספר לנו:\n• כמה סוסים?\n• יש מצלמות באורווה?\n• יש Wi-Fi / אינטרנט?\n• האם המצלמות תומכות ב-RTSP?';

  @override
  String get accessNameMissing => 'הזן את שמך.';

  @override
  String get accessEmailInvalid => 'הזן כתובת אימייל תקינה.';

  @override
  String get accessMessageMissing => 'כתוב הודעה קצרה.';

  @override
  String get accessSend => 'שליחת הבקשה';

  @override
  String get accessSending => 'שולח…';

  @override
  String get accessSentTitle => 'הבקשה נשלחה';

  @override
  String get accessSentMessage => 'תודה. צוות HCS ייצור איתך קשר בקרוב.';

  @override
  String get accessTooMany =>
      'יותר מדי בקשות מהכתובת הזו. נסה שוב בעוד כמה דקות.';

  @override
  String get drawerProfile => 'פרופיל';

  @override
  String get drawerLanguage => 'שפה';

  @override
  String get drawerPrivacy => 'מדיניות פרטיות';

  @override
  String get drawerLogOut => 'התנתקות';

  @override
  String get logOutTitle => 'לצאת מהאורווה?';

  @override
  String get logOutMessage => 'תצטרך להתחבר שוב כדי לראות את הסוסים שלך.';

  @override
  String get stay => 'הישאר';

  @override
  String appVersion(String version) {
    return 'גרסה $version';
  }

  @override
  String get profileName => 'שם';

  @override
  String get profileSignedInAs => 'מחובר בתור';

  @override
  String get profileMembership => 'חברות';

  @override
  String get rolePrivateMember => 'חבר פרטי';

  @override
  String get roleHcsAdmin => 'מנהל HCS';

  @override
  String get planCaring => 'תוכנית טיפול';

  @override
  String get planDiagnosing => 'תוכנית אבחון';

  @override
  String get memberFallbackName => 'חבר';

  @override
  String get languageSheetTitle => 'שפה';

  @override
  String languageChangeFailed(String reason) {
    return 'לא ניתן היה להחליף את השפה. $reason';
  }

  @override
  String get drawerAppearance => 'מראה';

  @override
  String get appearanceSheetTitle => 'מראה';

  @override
  String get themeDark => 'כהה';

  @override
  String get themeLight => 'בהיר';

  @override
  String get themeSystem => 'לפי הטלפון';

  @override
  String get horsesStillLoading => 'הסוסים שלך עדיין נטענים.';

  @override
  String get noHorsesInStable => 'עדיין אין סוסים באורווה שלך.';

  @override
  String get cantReachHcs => 'אין חיבור ל-HCS';

  @override
  String get loadingHorses => 'טוען את הסוסים שלך';

  @override
  String get fetchingHorses => 'מביאים את הסוסים שלך מ-HCS.';

  @override
  String get emptyChip => 'ריק';

  @override
  String get noHorsesTitle => 'עדיין אין סוסים';

  @override
  String get noHorsesMessage =>
      'האורווה מוכנה ומחכה. הסוסים שלך יופיעו כאן ברגע ש-HCS תשייך אותם אליך.';

  @override
  String get soundOff => 'השתקת הצליל';

  @override
  String get soundOn => 'הפעלת הצליל';

  @override
  String get previousHorse => 'הסוס הקודם';

  @override
  String get nextHorse => 'הסוס הבא';

  @override
  String get openDashboard => 'פתיחת לוח המעקב';

  @override
  String yourHorses(int count) {
    return 'הסוסים שלך ($count)';
  }

  @override
  String horseOfCount(int index, int count) {
    return 'סוס $index מתוך $count. הצגת כל הסוסים';
  }

  @override
  String get tipDrag => 'גרור כדי להסתכל מסביב לתא';

  @override
  String get tipPinch => 'צבוט כדי להתקרב';

  @override
  String get tipTapHorse => 'הקש על הסוס שלך כדי להגיד שלום';

  @override
  String get tipChangeHorse =>
      'החלק את הכרטיס או הקש על הנקודות כדי להחליף סוס';

  @override
  String get gotIt => 'הבנתי';

  @override
  String get translatorLabel => 'מתרגם הסוס, סתם בשביל הכיף';

  @override
  String get translatorQuiet => 'הקש על הסוס שלך כדי לשמוע מה הוא אולי אומר.';

  @override
  String translatorHistoryTitle(String name) {
    return 'מה $name אולי אומר';
  }

  @override
  String get translatorHistoryEmpty =>
      'עדיין כלום — תן לברכה להסתיים, דחוף את הסוס קלות, או נסה את מזלך ותראה מה יש לו להגיד.';

  @override
  String get translatorDisclaimer =>
      'סתם בשביל הכיף: ניחושים משעשעים, לא מידע בריאותי.';

  @override
  String get loadingStable => 'טוען את האורווה';

  @override
  String get stableLoadFailed =>
      'לא ניתן להציג את האורווה בתלת־ממד בטלפון הזה. הסוסים שלך עדיין למטה.';

  @override
  String get tabReports => 'דוחות';

  @override
  String get tabHome => 'בית';

  @override
  String get tabDashboard => 'לוח מעקב';

  @override
  String get tabReportsSemantic => 'לשונית דוחות';

  @override
  String get tabHomeSemantic => 'לשונית בית';

  @override
  String get tabDashboardSemantic => 'לשונית לוח מעקב';

  @override
  String bayPlate(String code) {
    return 'תא $code';
  }

  @override
  String get noStall => 'ללא תא';

  @override
  String get postureStanding => 'עומד';

  @override
  String get postureRolling => 'מתגלגל';

  @override
  String get postureLyingDown => 'שוכב';

  @override
  String get timelineOut => 'בחוץ';

  @override
  String get timelineIn => 'בפנים';

  @override
  String get timelineDrinking => 'שותה';

  @override
  String get timelineEating => 'אוכל';

  @override
  String durationHoursMinutes(int hours, int minutes) {
    return '$hours ש\' $minutes ד\'';
  }

  @override
  String durationHours(int hours) {
    return '$hours ש\'';
  }

  @override
  String durationMinutes(int minutes) {
    return '$minutes ד\'';
  }

  @override
  String durationMinutesSeconds(int minutes, int seconds) {
    return '$minutes ד\' $seconds שנ\'';
  }

  @override
  String durationSeconds(int seconds) {
    return '$seconds שנ\'';
  }

  @override
  String hoursValue(String hours) {
    return '$hours ש\'';
  }

  @override
  String get unitHours => 'ש\'';

  @override
  String get sectionVitality => 'חיוניות';

  @override
  String get sectionBehaviour => 'ציר ההתנהגות';

  @override
  String get score => 'ציון';

  @override
  String get vitalHydration => 'שתייה';

  @override
  String get vitalNutrition => 'תזונה';

  @override
  String get vitalActivity => 'פעילות';

  @override
  String get vitalCare => 'טיפול יומי';

  @override
  String get vitalWater => 'מים';

  @override
  String vitalOpenDetails(String vital, String value) {
    return '$vital: $value. פתיחת פרטים';
  }

  @override
  String careDone(int done, int scheduled) {
    return '$done/$scheduled בוצעו';
  }

  @override
  String get behaviourEmpty => 'מצלמת התא עוד לא ראתה את הסוס הזה היום.';

  @override
  String behaviourNow(String time) {
    return '$time · עכשיו';
  }

  @override
  String get liveCamera => 'מצלמת התא בשידור חי';

  @override
  String get fullScreen => 'מסך מלא';

  @override
  String get badgeLive => 'חי';

  @override
  String get badgeNoCamera => 'אין מצלמה';

  @override
  String get badgeOffline => 'לא מחוברת';

  @override
  String get badgeConnecting => 'מתחבר';

  @override
  String get hydrationTitle => 'שתייה';

  @override
  String get hydrationDescription =>
      'זמן השתייה היומי ומספר אירועי השתייה בשוקת האוטומטית.';

  @override
  String get drinkingTime => 'זמן שתייה';

  @override
  String get drinksNone => 'עוד לא נרשמה שתייה היום.';

  @override
  String get frequency => 'תדירות';

  @override
  String drinkingEvents(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count שתיות',
      one: 'שתייה אחת',
    );
    return '$_temp0';
  }

  @override
  String get nutritionTitle => 'צריכת מזון';

  @override
  String get nutritionDescription =>
      'זמן האכילה היומי ומספר אירועי האכילה באבוס.';

  @override
  String get eatingTime => 'זמן אכילה';

  @override
  String eatingEvents(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count אכילות',
      one: 'אכילה אחת',
    );
    return '$_temp0';
  }

  @override
  String get feedsNone => 'עוד לא נרשמה אכילה היום.';

  @override
  String get activityTitle => 'פעילות ותנועה';

  @override
  String get activityDescription => 'כל תנועה של הסוס מחוץ לתא (הבוקס).';

  @override
  String get goalWhy => 'למה היעד הזה?';

  @override
  String goalWhyTitle(String hours) {
    return 'למה $hours שעות?';
  }

  @override
  String goalWhyBody(String hours) {
    return 'המטרה היא לתת לסוסים חופש יומי לנוע, לרעות ולהתרועע, כדי לתמוך ברווחתם הגופנית והנפשית ולהפחית את הסיכונים שבשהייה ממושכת בתא. $hours שעות הן יעד מוצע לניהול האורווה, ולא מינימום שהוכח מדעית.';
  }

  @override
  String get goalSources => 'מקורות';

  @override
  String get sourceBhs => 'יציאה יומית למרעה וקשר חברתי.';

  @override
  String get sourceRspcaUk => 'פעילות גופנית יומית וגישה למרעה.';

  @override
  String get sourceRspcaAuExercise =>
      'תנועה תומכת במחזור הדם ועוזרת למנוע הצטברות נוזלים ברגליים.';

  @override
  String get sourceRspcaAuStabling =>
      'שהייה ממושכת בתא מגבילה תנועה, רעייה ומגע חברתי.';

  @override
  String goalValue(String value) {
    return 'יעד $value';
  }

  @override
  String goalWhyMinutesTitle(String minutes) {
    return 'למה $minutes דקות?';
  }

  @override
  String drinkingGoalBody(String minutes) {
    return 'סוסים שותים בפרקים קצרים, פחות מדקה בכל פעם וכמה פעמים ביום: כ-$minutes דקות בסך הכול. זהו יעד לניהול האורווה ולא מינימום שהוכח מדעית, כי גם סוג השוקת משפיע על משך השתייה.';
  }

  @override
  String eatingGoalBody(String hours) {
    return 'סוסי אורווה אוכלים את מנת המספוא שלהם במשך 5 עד 6 שעות ביום, ולכן $hours שעות הן המינימום. סוסים עם גישה חופשית לחציר אוכלים כ-12 שעות, כך שיותר עדיף.';
  }

  @override
  String careGoalTitle(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'למה $count ביקורים?',
      one: 'למה ביקור אחד?',
    );
    return '$_temp0';
  }

  @override
  String careGoalBody(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count ביקורי טיפול ביום',
      one: 'ביקור טיפול אחד ביום',
    );
    return '$_temp0: טיפוח, סבבי האכלה ובדיקות של צוות האורווה. זו התוכנית שהאורווה קובעת לסוס שלכם, וכל ביקור שהמצלמות רואות נספר בה.';
  }

  @override
  String get sourceGiannone =>
      'המחקר העדכני ביותר: מצלמה עם בינה מלאכותית צפתה בסוס אורווה 24 ימים. הוא שתה בפרקים קצרים, בעיקר בין 16:00 ל-22:00, והשתייה השתנתה מיום ליום.';

  @override
  String get sourceNymanDahlborn =>
      'סוסי אורווה שתו 16 עד 21 פעמים ביום, 10 עד 52 שניות בכל פעם.';

  @override
  String get sourceIowaState =>
      'סוס מבלה 5 עד 6 דקות ביום בשתייה, בכמה ביקורים במים.';

  @override
  String get sourceRagnarsson =>
      'סוסי אורווה אכלו את מנת המספוא שלהם במשך 5.1 עד 6.1 שעות ביום (81 עד 96 דקות לכל ק״ג חומר יבש).';

  @override
  String get sourceAuer =>
      'סקירה של חלוקת הזמן ביממה: סוסי אורווה במנות מוגבלות אכלו 10 עד 16% מהיממה (2.4 עד 3.8 שעות), ועם גישה חופשית לחציר עד 64%.';

  @override
  String get sourceFreeHay =>
      'סקירת המחקר: סוסי אורווה עם גישה חופשית לחציר אוכלים כ-12 שעות ביום (Ralston 1986).';

  @override
  String get outingTitle => 'מחוץ לתא';

  @override
  String get outingLeaving => 'יציאה';

  @override
  String get outingBack => 'חזרה';

  @override
  String get outingNoVideo => 'אין וידאו';

  @override
  String get outingStillOut => 'עדיין בחוץ';

  @override
  String get outingsNone => 'הסוס עוד לא יצא מהתא היום.';

  @override
  String get activeTime => 'זמן פעילות';

  @override
  String hoursTotal(String hours) {
    return '$hours שעות';
  }

  @override
  String goalHours(String hours) {
    return 'יעד $hours ש\'';
  }

  @override
  String get goalMet => 'הושג';

  @override
  String get goalNotYet => 'עוד לא';

  @override
  String get careTitle => 'טיפול יומי';

  @override
  String get careDescription =>
      'כל ביקור של המטפל בתא, מתועד מהכניסה ועד היציאה.';

  @override
  String get careNone => 'עוד לא נרשמו ביקורי מטפל היום.';

  @override
  String get boxEntries => 'כניסות לתא';

  @override
  String careOf(int done, int scheduled) {
    return '$done מתוך $scheduled בוצעו';
  }

  @override
  String get timeInBox => 'זמן בתא';

  @override
  String get openReportByDate => 'פתיחת דוח לפי תאריך';

  @override
  String get noReports => 'עדיין אין דוחות';

  @override
  String dayMean(int days) {
    return 'ממוצע $days ימים';
  }

  @override
  String get today => 'היום';

  @override
  String reportRowSemantics(String date, String title, String percent) {
    return '$date: $title, $percent. פתיחת הדוח';
  }

  @override
  String get pickReportHelp => 'פתיחת דוח';

  @override
  String get pickReportConfirm => 'פתיחה';

  @override
  String get backToReports => 'חזרה לדוחות';

  @override
  String get vitality => 'חיוניות';

  @override
  String reportSentence(String name, String mood, String when) {
    return '\"$name היה $mood $when.\"';
  }

  @override
  String get whenToday => 'היום';

  @override
  String get whenYesterday => 'אתמול';

  @override
  String whenOn(String day) {
    return 'ביום $day';
  }

  @override
  String get pillarHydration => 'שתייה';

  @override
  String get pillarNutrition => 'תזונה';

  @override
  String get pillarMovement => 'תנועה';

  @override
  String get pillarCare => 'טיפול';

  @override
  String get movementActive => 'פעיל';

  @override
  String get movementSteady => 'יציב';

  @override
  String get movementRested => 'נח';

  @override
  String careVisits(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'ביקורים',
      one: 'ביקור',
    );
    return '$_temp0';
  }

  @override
  String drinksCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count שתיות',
      one: 'שתייה אחת',
    );
    return '$_temp0';
  }

  @override
  String mealsCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count פעמים',
      two: 'פעמיים',
      one: 'פעם אחת',
    );
    return '$_temp0';
  }

  @override
  String get reportVideos => 'סרטונים';

  @override
  String videosCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count סרטונים',
      one: 'סרטון אחד',
    );
    return '$_temp0';
  }

  @override
  String get videosNone => 'אין סרטונים שמורים ליום הזה.';

  @override
  String get videoCare => 'ביקור מטפל';

  @override
  String get videoGroupOutings => 'מחוץ לתא';

  @override
  String get videoOut => 'יצא מהתא';

  @override
  String get videoIn => 'חזר לתא';

  @override
  String get copyLink => 'העתקת קישור';

  @override
  String get linkCopied => 'הקישור הועתק';

  @override
  String get watchVideo => 'צפייה בסרטון';

  @override
  String get narrativeRestlessTitle => 'חסר מנוחה ומתגלגל';

  @override
  String get narrativeRestlessMood => 'חסר מנוחה, ומתגלגל יותר מהרגיל';

  @override
  String get narrativeLightOnWaterTitle => 'שתה מעט';

  @override
  String get narrativeLightOnWaterMood => 'דל מעט בשתייה';

  @override
  String get narrativeOffFeedTitle => 'לא אוכל כרגיל';

  @override
  String get narrativeOffFeedMood => 'בררן ליד האבוס';

  @override
  String get narrativeNoCareTitle => 'ללא ביקור מטפל';

  @override
  String get narrativeNoCareMood => 'ללא ביקור של המטפל';

  @override
  String get narrativeLongOutingTitle => 'יום ארוך בחוץ';

  @override
  String get narrativeLongOutingMood => 'מחוץ לתא רוב היום';

  @override
  String get narrativeHighEnergyTitle => 'יום פעיל';

  @override
  String get narrativeHighEnergyMood => 'פעיל ובתנועה';

  @override
  String get narrativeDeepRestTitle => 'מנוחה עמוקה ושקט';

  @override
  String get narrativeDeepRestMood => 'נח לעומק ושקט בתא';

  @override
  String get narrativeVibrantTitle => 'מלא חיים ורגוע';

  @override
  String get narrativeVibrantMood => 'מלא חיים, רגוע ובשיא כושרו';

  @override
  String get narrativeSettledTitle => 'מאוזן ויציב';

  @override
  String get narrativeSettledMood => 'מאוזן, יציב ומרוצה';

  @override
  String get narrativeQuietTitle => 'יום שקט יותר';

  @override
  String get narrativeQuietMood => 'שקט מהרגיל';

  @override
  String get narrativeUnseenTitle => 'מחוץ לטווח';

  @override
  String get narrativeUnseenMood => 'מחוץ לטווח מצלמת התא';

  @override
  String get drawerAcademy => 'אקדמיה';

  @override
  String get academyTitle => 'האקדמיה של HCS';

  @override
  String tourStepOf(int index, int count) {
    return 'שלב $index מתוך $count';
  }

  @override
  String get tourStart => 'יוצאים לדרך';

  @override
  String get tourNext => 'הבא';

  @override
  String get tourBack => 'חזרה';

  @override
  String get tourFinish => 'סיום';

  @override
  String get tourShowMe => 'הראה לי';

  @override
  String get tourEnd => 'סיום הסיור';

  @override
  String get tourSkip => 'דלג';

  @override
  String get tourDoIt => 'הקש על הכפתור המודגש';

  @override
  String tourWelcomeTitle(String name) {
    return 'ברוך הבא, $name';
  }

  @override
  String get tourWelcomeBody => 'סיור של דקה באורווה שלך. אפשר לסיים בכל רגע.';

  @override
  String get tourStageTitle => 'חצר האורווה שלך';

  @override
  String get tourStageBody =>
      'הסוס שלך, חי בתלת־ממד. גרור כדי להסתכל, צבוט כדי להתקרב. נסה:';

  @override
  String get tourTapOnce => 'הקש פעם אחת';

  @override
  String get tourTapOnceResult => 'הוא מנענע את ראשו';

  @override
  String get tourTapTwice => 'הקש פעמיים, מהר';

  @override
  String get tourTapTwiceResult => 'הוא מתרומם על רגליו';

  @override
  String get tourPracticeDone => 'כל הכבוד! ככה הסוס עונה לך.';

  @override
  String get tourPracticeLocked => 'נסה את שתיהן כדי להמשיך';

  @override
  String get tourCardTitle => 'כרטיס הסוס';

  @override
  String get tourCardBody => 'שם ותא. החלק כדי להחליף סוס.';

  @override
  String get tourTranslatorTitle => 'מתרגם הסוס';

  @override
  String get tourTranslatorBody =>
      'ניחוש משעשע לכל צהלה, לא ייעוץ רפואי. הקש כדי לראות את כולן.';

  @override
  String get tourSoundTitle => 'צלילי האורווה';

  @override
  String get tourSoundBody => 'צליל פועל או כבוי. הבחירה נשמרת.';

  @override
  String get tourEnterTitle => 'פתח את לוח המעקב';

  @override
  String get tourEnterBody =>
      'הקש על \"פתיחת לוח המעקב\" כדי לראות את היום של הסוס.';

  @override
  String get tourCameraTitle => 'מצלמה חיה';

  @override
  String get tourCameraBody => 'הסוס שלך, עכשיו. הקש על מסך מלא כדי להתקרב.';

  @override
  String get tourWellnessTitle => 'הציון של היום';

  @override
  String get tourWellnessBody => 'מים, מזון, תנועה וטיפול במספר אחד.';

  @override
  String get tourVitalsTitle => 'ארבעת המדדים';

  @override
  String get tourVitalsBody =>
      'הקש על אחד כדי לראות כל אירוע, את הסרטון ואת היעד.';

  @override
  String get tourBehaviourTitle => 'ציר ההתנהגות';

  @override
  String get tourBehaviourBody =>
      'היום מחצות; העיגול המואר הוא עכשיו. מתגלגל יותר מהרגיל? ספר ל-HCS.';

  @override
  String get tourReportsTabTitle => 'דוחות יומיים';

  @override
  String get tourReportsTabBody => 'הקש על סמל הדוחות כדי להסתכל אחורה.';

  @override
  String get tourMeanTitle => 'מבט על 7 ימים';

  @override
  String get tourMeanBody => 'ממוצע השבוע. קרא כל יום שנמוך ממנו בהרבה.';

  @override
  String get tourCalendarTitle => 'כל תאריך';

  @override
  String get tourCalendarBody => 'בחר יום כדי לפתוח את הדוח שלו.';

  @override
  String get tourFeedTitle => 'פתח דוח';

  @override
  String get tourFeedBody => 'הקש על החדש ביותר.';

  @override
  String get tourHomeTabTitle => 'חזרה לאורווה';

  @override
  String get tourHomeTabBody => 'הקש על סמל הבית. הסרגל הזה מוביל לכל מקום.';

  @override
  String get tourMenuTitle => 'התפריט';

  @override
  String get tourMenuBody => 'החשבון וההגדרות שלך. הקש כדי לפתוח.';

  @override
  String get tourFinishTitle => 'הכול מוכן';

  @override
  String get tourFinishBody => 'תהנה מהסוסים.';

  @override
  String get tourLanguageTitle => 'בחר שפה';

  @override
  String get tourLanguageBody => 'לסיור ולאפליקציה. אפשר לשנות בכל עת מהתפריט.';

  @override
  String get tourReportDayTitle => 'דוח לכל יום';

  @override
  String get tourReportDayBody => 'מוכן בחצות, עם התראה.';

  @override
  String get tourReportVitalityTitle => 'הציון של היום';

  @override
  String get tourReportVitalityBody => 'טבעת אחת ושורה על מצב הסוס.';

  @override
  String get tourReportPillarsTitle => 'ארבעת העמודים';

  @override
  String get tourReportPillarsBody =>
      'מים, מזון, תנועה וטיפול, כל אחד מול היעד שלו.';

  @override
  String get tourReportMomentsTitle => 'סרטונים';

  @override
  String get tourReportMomentsBody =>
      'כל שתייה, ארוחה, ביקור ויציאה. הקש לצפייה; לכל אחד קישור לשיתוף.';

  @override
  String get tourReportBackTitle => 'חזרה לדוחות';

  @override
  String get tourReportBackBody => 'הקש על חזרה.';

  @override
  String get tourDrawerProfileBody => 'השם, המייל והחברות שלך.';

  @override
  String get tourDrawerAcademyBody => 'הפעל את הסיור שוב בכל עת.';

  @override
  String get tourDrawerLanguageBody => 'שנה את שפת האפליקציה.';

  @override
  String get tourDrawerAppearanceBody => 'כהה, בהיר או לפי הטלפון.';

  @override
  String get tourDrawerPrivacyBody => 'איך HCS מגנה על הנתונים שלך.';

  @override
  String get tourDrawerLogOutBody => 'התנתקות בטלפון הזה.';

  @override
  String get reportShare => 'שיתוף או הורדה';

  @override
  String get reportSharePdf => 'שיתוף כ-PDF';

  @override
  String get reportSharePdfDetail =>
      'שלח אותו בוואטסאפ, במייל או בכל אפליקציה אחרת';

  @override
  String get reportSavePdf => 'הורדה או הדפסה';

  @override
  String get reportSavePdfDetail => 'שמור את קובץ ה-PDF בטלפון, או הדפס אותו';

  @override
  String get reportPdfFailed =>
      'לא ניתן היה להכין את קובץ ה-PDF של הדוח. נסה שוב.';

  @override
  String get reportPdfTitle => 'דוח יומי';

  @override
  String reportPdfPrepared(String when) {
    return 'הוכן על ידי HCS ב-$when';
  }

  @override
  String get tourReportShareTitle => 'שיתוף או הורדה';

  @override
  String get tourReportShareBody => 'שלח כ-PDF לווטרינר או למאמן, או הדפס.';

  @override
  String get playRecording => 'הפעלה';

  @override
  String get pauseRecording => 'השהיה';

  @override
  String get drawerSupport => 'תמיכה';

  @override
  String get tourDrawerSupportBody => 'צ\'אט עם צוות HCS, כאן.';

  @override
  String get supportTitle => 'תמיכת HCS';

  @override
  String get supportTyping => 'מקלידים…';

  @override
  String get supportTypingLabel => 'צוות התמיכה של HCS מקליד';

  @override
  String get supportEmpty =>
      'איך אפשר לעזור? כתבו לתמיכה של HCS על הסוסים, על החברות או על האפליקציה, והצוות יענה כאן.';

  @override
  String get supportHint => 'הודעה';

  @override
  String get supportSend => 'שליחה';

  @override
  String get supportSendFailed => 'לא ניתן היה לשלוח את ההודעה. נסו שוב.';

  @override
  String get supportYou => 'את/ה';

  @override
  String get supportYesterday => 'אתמול';

  @override
  String get supportReply => 'תשובה';

  @override
  String get supportCopy => 'העתקה';

  @override
  String get supportCopied => 'ההודעה הועתקה';

  @override
  String get supportCancelReply => 'ביטול תשובה';

  @override
  String get supportRetry => 'ניסיון חוזר';

  @override
  String get supportDelete => 'מחיקה';

  @override
  String get supportReactFailed => 'לא ניתן היה לשמור את התגובה. נסו שוב.';

  @override
  String get supportStatusSending => 'שולח';

  @override
  String get supportStatusSent => 'נשלחה';

  @override
  String get supportStatusDelivered => 'נמסרה';

  @override
  String get supportStatusSeen => 'נקראה';

  @override
  String get supportStatusFailed => 'לא נשלחה. הקישו לניסיון חוזר.';

  @override
  String get supportAttach => 'שליחת תמונה או סרטון';

  @override
  String get supportFromLibrary => 'תמונה או סרטון מהספרייה';

  @override
  String get supportTakePhoto => 'צילום תמונה';

  @override
  String get supportPhoto => 'תמונה';

  @override
  String get supportVideo => 'סרטון';

  @override
  String get supportCaptionHint => 'הוספת הודעה (לא חובה)';

  @override
  String supportFileTooBig(String size) {
    return 'הקובץ הזה בגודל $size. תמונות וסרטונים יכולים להיות עד 5MB.';
  }

  @override
  String get supportFileNotMedia => 'אפשר לשלוח רק תמונות וסרטונים.';

  @override
  String get supportFileUnreadable => 'לא ניתן לפתוח את הקובץ. נסו קובץ אחר.';

  @override
  String get supportPhotoFailed => 'לא ניתן לטעון את התמונה.';

  @override
  String get supportPlayVideo => 'הפעלת הסרטון';

  @override
  String supportReactWith(String emoji) {
    return 'תגובה עם $emoji';
  }

  @override
  String get supportChannel => 'הודעות מתמיכת HCS';

  @override
  String get horseAlertsChannel => 'היום של הסוס שלך';

  @override
  String supportUnread(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count הודעות שלא נקראו מתמיכת HCS',
      one: 'הודעה אחת שלא נקראה מתמיכת HCS',
    );
    return '$_temp0';
  }

  @override
  String get profileDeleteAccount => 'מחיקת החשבון';

  @override
  String get deleteAccountTitle => 'למחוק את החשבון שלך?';

  @override
  String get deleteAccountMessage =>
      'החשבון שלך יימחק ולא תוכל להתחבר אליו יותר, והטלפון הזה יפסיק לקבל התראות. הסוסים שלך נשארים בטיפול HCS. HCS שומר את החשבון שלך 10 ימים למקרה שתבקש לשחזר אותו, ולאחר מכן הוא נמחק לצמיתות. הזן את הסיסמה שלך לאישור.';

  @override
  String get deleteAccountPassword => 'סיסמה';

  @override
  String get deleteAccountConfirm => 'מחק';

  @override
  String get deleteAccountKeep => 'השאר את החשבון';

  @override
  String get deleteAccountWrongPassword => 'זו לא הסיסמה שלך.';

  @override
  String deleteAccountTriesLeft(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'נותרו $count ניסיונות',
      two: 'נותרו שני ניסיונות',
      one: 'נותר ניסיון אחד',
    );
    return 'זו לא הסיסמה שלך. $_temp0, ואז המחיקה תיחסם לשעה.';
  }

  @override
  String deleteAccountLocked(String time) {
    return 'יותר מדי סיסמאות שגויות. אפשר לנסות שוב בעוד $time.';
  }

  @override
  String get deleteAccountAdmin =>
      'זהו חשבון מנהל. חשבונות מנהלים נמחקים מאתר הניהול, לא מהאפליקציה.';

  @override
  String get deleteAccountFailed =>
      'לא ניתן היה למחוק את החשבון שלך. בדוק את החיבור ונסה שוב.';

  @override
  String get accountDeleted =>
      'החשבון שלך נמחק. פנה ל-HCS תוך 10 ימים כדי לשחזר אותו; לאחר מכן הוא נמחק לצמיתות.';
}
