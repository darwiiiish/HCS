// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Arabic (`ar`).
class AppLocalizationsAr extends AppLocalizations {
  AppLocalizationsAr([String locale = 'ar']) : super(locale);

  @override
  String get appTitle => 'HCS';

  @override
  String get signedOutByHcs =>
      'سجّلت HCS خروجك. سجّل الدخول مرة أخرى للمتابعة.';

  @override
  String get tryAgain => 'حاول مرة أخرى';

  @override
  String get retry => 'إعادة المحاولة';

  @override
  String notUpToDate(String reason) {
    return 'البيانات غير محدّثة. $reason';
  }

  @override
  String get menu => 'القائمة';

  @override
  String get close => 'إغلاق';

  @override
  String get errorWrongCredentials =>
      'البريد الإلكتروني وكلمة المرور لا يطابقان أي عضو.';

  @override
  String get errorBadEmail => 'أدخل البريد الإلكتروني المسجّل لدى HCS.';

  @override
  String get errorTooManyAttempts =>
      'محاولات كثيرة. انتظر دقيقة ثم حاول مرة أخرى.';

  @override
  String get errorUnreachable => 'تعذّر الوصول إلى الإسطبل. تحقّق من اتصالك.';

  @override
  String get errorHorseGone => 'لم يعد هذا الحصان في إسطبلك.';

  @override
  String get errorUnknown => 'حدث خطأ في الإسطبل. حاول مرة أخرى.';

  @override
  String errorNoApp(String target) {
    return 'لا يوجد تطبيق على هذا الهاتف يمكنه فتح $target.';
  }

  @override
  String get loginEmailLabel => 'البريد الإلكتروني';

  @override
  String get loginEmailHint => 'أدخل بريدك الإلكتروني';

  @override
  String get loginEmailMissing => 'أدخل عنوان بريدك الإلكتروني.';

  @override
  String get loginPasswordLabel => 'كلمة المرور';

  @override
  String get loginPasswordHint => 'أدخل كلمة المرور';

  @override
  String get loginPasswordMissing => 'أدخل كلمة المرور.';

  @override
  String get rememberMe => 'تذكّرني';

  @override
  String get forgotPassword => 'نسيت كلمة المرور؟';

  @override
  String get signIn => 'تسجيل الدخول';

  @override
  String get signingIn => 'جارٍ تسجيل الدخول…';

  @override
  String get showPassword => 'إظهار كلمة المرور';

  @override
  String get hidePassword => 'إخفاء كلمة المرور';

  @override
  String get forgotTitle => 'نسيت كلمة المرور؟';

  @override
  String get forgotEmailMessage =>
      'أدخل البريد الإلكتروني المسجّل لدى HCS وسنرسل إليك رمزًا من 6 أرقام.';

  @override
  String get forgotSendCode => 'إرسال الرمز';

  @override
  String get forgotSending => 'جارٍ الإرسال…';

  @override
  String get forgotCodeTitle => 'تحقّق من بريدك';

  @override
  String forgotCodeMessage(String email) {
    return 'أرسلنا رمزًا من 6 أرقام إلى $email. الرمز صالح لمدة 10 دقائق.';
  }

  @override
  String get forgotCodeHint => 'الرمز المكوّن من 6 أرقام';

  @override
  String get forgotCodeMissing => 'أدخل الرمز المكوّن من 6 أرقام من الرسالة.';

  @override
  String get forgotCodeWrong => 'الرمز خاطئ أو انتهت صلاحيته.';

  @override
  String get forgotContinue => 'متابعة';

  @override
  String get forgotChecking => 'جارٍ التحقّق…';

  @override
  String get forgotResend => 'إرسال رمز جديد';

  @override
  String get forgotResent => 'رمز جديد في الطريق إليك.';

  @override
  String get forgotWrongEmail => 'البريد خاطئ؟';

  @override
  String get forgotNewTitle => 'اختر كلمة مرور جديدة';

  @override
  String forgotNewMessage(int count) {
    return 'استخدم $count أحرف على الأقل.';
  }

  @override
  String get forgotNewPasswordHint => 'كلمة المرور الجديدة';

  @override
  String get forgotConfirmHint => 'تأكيد كلمة المرور الجديدة';

  @override
  String forgotPasswordShort(int count) {
    return 'استخدم $count أحرف على الأقل.';
  }

  @override
  String get forgotPasswordMismatch => 'كلمتا المرور غير متطابقتين.';

  @override
  String get forgotSave => 'تغيير كلمة المرور';

  @override
  String get forgotSaving => 'جارٍ الحفظ…';

  @override
  String get forgotDoneTitle => 'تم تغيير كلمة المرور';

  @override
  String get forgotDoneMessage =>
      'يمكنك الآن تسجيل الدخول بكلمة المرور الجديدة.';

  @override
  String get forgotBackToSignIn => 'العودة إلى تسجيل الدخول';

  @override
  String get requestAccess => 'طلب العضوية';

  @override
  String get membershipTitle => 'انضم إلى HCS';

  @override
  String get membershipMessage =>
      'يرتّب فريق HCS العضويات. تواصل معهم وسيُنشئون حسابك ويعطونك بيانات الدخول.';

  @override
  String get membershipEmailSubject => 'استفسار عن العضوية';

  @override
  String get accessNameHint => 'اسمك';

  @override
  String get accessEmailHint => 'بريدك الإلكتروني';

  @override
  String get accessMessageHint =>
      'أخبرنا:\n• كم عدد الخيول؟\n• هل توجد كاميرات في الإسطبل؟\n• هل يوجد واي فاي / إنترنت؟\n• هل تدعم الكاميرات RTSP؟';

  @override
  String get accessNameMissing => 'أدخل اسمك.';

  @override
  String get accessEmailInvalid => 'أدخل بريدًا إلكترونيًا صحيحًا.';

  @override
  String get accessMessageMissing => 'اكتب رسالة قصيرة.';

  @override
  String get accessSend => 'إرسال الطلب';

  @override
  String get accessSending => 'جارٍ الإرسال…';

  @override
  String get accessSentTitle => 'تم إرسال الطلب';

  @override
  String get accessSentMessage => 'شكرًا لك. سيتواصل معك فريق HCS قريبًا.';

  @override
  String get accessTooMany =>
      'طلبات كثيرة من هذا العنوان. حاول مرة أخرى بعد دقائق.';

  @override
  String get drawerProfile => 'الملف الشخصي';

  @override
  String get drawerLanguage => 'اللغة';

  @override
  String get drawerPrivacy => 'سياسة الخصوصية';

  @override
  String get drawerLogOut => 'تسجيل الخروج';

  @override
  String get logOutTitle => 'مغادرة الإسطبل؟';

  @override
  String get logOutMessage => 'ستحتاج إلى تسجيل الدخول مرة أخرى لرؤية خيولك.';

  @override
  String get stay => 'البقاء';

  @override
  String appVersion(String version) {
    return 'الإصدار $version';
  }

  @override
  String get profileName => 'الاسم';

  @override
  String get profileSignedInAs => 'مسجّل الدخول باسم';

  @override
  String get profileMembership => 'العضوية';

  @override
  String get rolePrivateMember => 'عضو خاص';

  @override
  String get roleHcsAdmin => 'مسؤول HCS';

  @override
  String get planCaring => 'خطة الرعاية';

  @override
  String get planDiagnosing => 'خطة التشخيص';

  @override
  String get memberFallbackName => 'عضو';

  @override
  String get languageSheetTitle => 'اللغة';

  @override
  String languageChangeFailed(String reason) {
    return 'تعذّر تغيير اللغة. $reason';
  }

  @override
  String get drawerAppearance => 'المظهر';

  @override
  String get appearanceSheetTitle => 'المظهر';

  @override
  String get themeDark => 'داكن';

  @override
  String get themeLight => 'فاتح';

  @override
  String get themeSystem => 'حسب الهاتف';

  @override
  String get horsesStillLoading => 'ما زال تحميل خيولك جاريًا.';

  @override
  String get noHorsesInStable => 'لا توجد خيول في إسطبلك بعد.';

  @override
  String get cantReachHcs => 'تعذّر الوصول إلى HCS';

  @override
  String get loadingHorses => 'جارٍ تحميل خيولك';

  @override
  String get fetchingHorses => 'نجلب خيولك من HCS.';

  @override
  String get emptyChip => 'فارغ';

  @override
  String get noHorsesTitle => 'لا خيول بعد';

  @override
  String get noHorsesMessage =>
      'الإسطبل مفروش وبانتظارها. ستظهر خيولك هنا فور أن تخصّصها HCS لك.';

  @override
  String get soundOff => 'إيقاف الصوت';

  @override
  String get soundOn => 'تشغيل الصوت';

  @override
  String get previousHorse => 'الحصان السابق';

  @override
  String get nextHorse => 'الحصان التالي';

  @override
  String get openDashboard => 'فتح لوحة المتابعة';

  @override
  String yourHorses(int count) {
    return 'خيولك ($count)';
  }

  @override
  String horseOfCount(int index, int count) {
    return 'الحصان $index من $count. عرض كل الخيول';
  }

  @override
  String get tipDrag => 'اسحب للتجوّل حول المربط';

  @override
  String get tipPinch => 'قرّب إصبعيك أو باعدهما للتكبير';

  @override
  String get tipTapHorse => 'انقر على حصانك لتحيّيه';

  @override
  String get tipChangeHorse => 'اسحب البطاقة أو انقر على النقاط لتغيير الحصان';

  @override
  String get gotIt => 'فهمت';

  @override
  String get translatorLabel => 'مترجم الحصان، للتسلية فقط';

  @override
  String get translatorQuiet => 'انقر على حصانك لتسمع ما قد يقوله.';

  @override
  String translatorHistoryTitle(String name) {
    return 'ما قد يقوله $name';
  }

  @override
  String get translatorHistoryEmpty =>
      'لا شيء بعد — دع التحية تكتمل، أو داعب الحصان، أو جرّب حظك وانظر ماذا سيقول.';

  @override
  String get translatorDisclaimer =>
      'للتسلية فقط: تخمينات مرحة، وليست معلومات صحية.';

  @override
  String get loadingStable => 'جارٍ تحميل الإسطبل';

  @override
  String get stableLoadFailed =>
      'تعذّر عرض الإسطبل ثلاثي الأبعاد على هذا الهاتف. خيولك ما زالت في الأسفل.';

  @override
  String get tabReports => 'التقارير';

  @override
  String get tabHome => 'الرئيسية';

  @override
  String get tabDashboard => 'لوحة المتابعة';

  @override
  String get tabReportsSemantic => 'تبويب التقارير';

  @override
  String get tabHomeSemantic => 'تبويب الرئيسية';

  @override
  String get tabDashboardSemantic => 'تبويب لوحة المتابعة';

  @override
  String bayPlate(String code) {
    return 'مربط $code';
  }

  @override
  String get noStall => 'بلا مربط';

  @override
  String get postureStanding => 'واقف';

  @override
  String get postureRolling => 'يتمرّغ';

  @override
  String get postureLyingDown => 'مستلقٍ';

  @override
  String get timelineOut => 'بالخارج';

  @override
  String get timelineIn => 'بالداخل';

  @override
  String get timelineDrinking => 'يشرب';

  @override
  String get timelineEating => 'يأكل';

  @override
  String durationHoursMinutes(int hours, int minutes) {
    return '$hours س $minutes د';
  }

  @override
  String durationHours(int hours) {
    return '$hours س';
  }

  @override
  String durationMinutes(int minutes) {
    return '$minutes د';
  }

  @override
  String durationMinutesSeconds(int minutes, int seconds) {
    return '$minutes د $seconds ث';
  }

  @override
  String durationSeconds(int seconds) {
    return '$seconds ث';
  }

  @override
  String hoursValue(String hours) {
    return '$hours س';
  }

  @override
  String get unitHours => 'س';

  @override
  String get sectionVitality => 'الحيوية';

  @override
  String get sectionBehaviour => 'السلوك خلال اليوم';

  @override
  String get score => 'النتيجة';

  @override
  String get vitalHydration => 'الترطيب';

  @override
  String get vitalNutrition => 'التغذية';

  @override
  String get vitalActivity => 'النشاط';

  @override
  String get vitalCare => 'الرعاية اليومية';

  @override
  String get vitalWater => 'الماء';

  @override
  String vitalOpenDetails(String vital, String value) {
    return '$vital: $value. عرض التفاصيل';
  }

  @override
  String careDone(int done, int scheduled) {
    return 'تم $done من $scheduled';
  }

  @override
  String get behaviourEmpty => 'لم ترَ كاميرا المربط هذا الحصان بعد اليوم.';

  @override
  String behaviourNow(String time) {
    return '$time · الآن';
  }

  @override
  String get liveCamera => 'كاميرا المربط المباشرة';

  @override
  String get fullScreen => 'ملء الشاشة';

  @override
  String get badgeLive => 'مباشر';

  @override
  String get badgeNoCamera => 'لا توجد كاميرا';

  @override
  String get badgeOffline => 'غير متصلة';

  @override
  String get badgeConnecting => 'جارٍ الاتصال';

  @override
  String get hydrationTitle => 'الترطيب';

  @override
  String get hydrationDescription =>
      'وقت الشرب اليومي وعدد مرات الشرب عند المشرب الآلي.';

  @override
  String get drinkingTime => 'وقت الشرب';

  @override
  String get drinksNone => 'لم يُسجَّل أي شرب بعد اليوم.';

  @override
  String get frequency => 'عدد المرات';

  @override
  String drinkingEvents(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count مرة شرب',
      many: '$count مرة شرب',
      few: '$count مرات شرب',
      two: 'مرتا شرب',
      one: 'مرة شرب واحدة',
      zero: 'لم يشرب بعد',
    );
    return '$_temp0';
  }

  @override
  String get nutritionTitle => 'استهلاك الغذاء';

  @override
  String get nutritionDescription =>
      'وقت الأكل اليومي وعدد مرات الأكل عند المعلف.';

  @override
  String get eatingTime => 'وقت الأكل';

  @override
  String eatingEvents(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count مرة أكل',
      many: '$count مرة أكل',
      few: '$count مرات أكل',
      two: 'مرتا أكل',
      one: 'مرة أكل واحدة',
      zero: 'لم يأكل بعد',
    );
    return '$_temp0';
  }

  @override
  String get feedsNone => 'لم يُسجَّل أي أكل بعد اليوم.';

  @override
  String get activityTitle => 'النشاط والحركة';

  @override
  String get activityDescription =>
      'أي حركة يقوم بها الحصان خارج المربط (البوكس).';

  @override
  String get goalWhy => 'لماذا هذا الهدف؟';

  @override
  String goalWhyTitle(String hours) {
    return 'لماذا $hours ساعات؟';
  }

  @override
  String goalWhyBody(String hours) {
    return 'الهدف هو منح الخيول حرية يومية للحركة والرعي والتواصل مع غيرها، بما يدعم صحتها الجسدية والنفسية ويقلل المخاطر المرتبطة بالحبس لفترات طويلة. $hours ساعات هدف مقترح لإدارة الإسطبل، وليس حدًّا أدنى مثبتًا علميًا.';
  }

  @override
  String get goalSources => 'المصادر';

  @override
  String get sourceBhs => 'الخروج اليومي إلى المرعى والتواصل مع الخيول الأخرى.';

  @override
  String get sourceRspcaUk => 'التمرين اليومي وإتاحة الوصول إلى المرعى.';

  @override
  String get sourceRspcaAuExercise =>
      'الحركة تدعم الدورة الدموية وتساعد على منع تجمّع السوائل في الأرجل.';

  @override
  String get sourceRspcaAuStabling =>
      'الحبس الطويل يقيّد الحركة والرعي والتواصل مع الخيول الأخرى.';

  @override
  String goalValue(String value) {
    return 'الهدف $value';
  }

  @override
  String goalWhyMinutesTitle(String minutes) {
    return 'لماذا $minutes دقائق؟';
  }

  @override
  String drinkingGoalBody(String minutes) {
    return 'تشرب الخيول على دفعات قصيرة، أقل من دقيقة كل مرة وعدة مرات في اليوم: نحو $minutes دقائق في المجموع. وهو هدف لإدارة الإسطبل وليس حدًّا أدنى مثبتًا علميًا، إذ يؤثر نوع المشرب أيضًا في مدة الشرب.';
  }

  @override
  String eatingGoalBody(String hours) {
    return 'تستغرق خيول الإسطبل من 5 إلى 6 ساعات يوميًا لتأكل حصتها من العلف الخشن، لذا فإن $hours ساعات هي الحد الأدنى. والخيول التي يتاح لها الدريس بحرية تأكل نحو 12 ساعة، فالأكثر أفضل.';
  }

  @override
  String careGoalTitle(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'لماذا $count زيارة؟',
      few: 'لماذا $count زيارات؟',
      two: 'لماذا زيارتان؟',
      one: 'لماذا زيارة واحدة؟',
    );
    return '$_temp0';
  }

  @override
  String careGoalBody(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count زيارة رعاية يوميًا',
      few: '$count زيارات رعاية يوميًا',
      two: 'زيارتا رعاية يوميًا',
      one: 'زيارة رعاية واحدة يوميًا',
    );
    return '$_temp0: تنظيف الخيل وجولات التغذية والفحوصات من فريق الإسطبل. هذه هي الخطة التي يضعها الإسطبل لخيلك، وكل زيارة تراها الكاميرات تُحتسب منها.';
  }

  @override
  String get sourceGiannone =>
      'أحدث دراسة: راقبت كاميرا بالذكاء الاصطناعي حصانًا في الإسطبل 24 يومًا. شرب على دفعات قصيرة، أغلبها بين 4 و10 مساءً، وتفاوت شربه من يوم لآخر.';

  @override
  String get sourceNymanDahlborn =>
      'شربت خيول الإسطبل من 16 إلى 21 مرة يوميًا، من 10 إلى 52 ثانية كل مرة.';

  @override
  String get sourceIowaState =>
      'يقضي الحصان من 5 إلى 6 دقائق يوميًا في الشرب، على عدة زيارات للماء.';

  @override
  String get sourceRagnarsson =>
      'استغرقت خيول الإسطبل من 5.1 إلى 6.1 ساعات يوميًا لتأكل حصتها من العلف الخشن (81 إلى 96 دقيقة لكل كغ من المادة الجافة).';

  @override
  String get sourceAuer =>
      'مراجعة لتوزيع وقت الخيول على مدار 24 ساعة: أكلت خيول الإسطبل ذات الحصص المقننة 10 إلى 16% من اليوم (2.4 إلى 3.8 ساعات)، ومع إتاحة الدريس بحرية حتى 64%.';

  @override
  String get sourceFreeHay =>
      'مراجعة للأبحاث: تأكل خيول الإسطبل التي يتاح لها الدريس بحرية نحو 12 ساعة يوميًا (Ralston 1986).';

  @override
  String get outingTitle => 'خارج المربط';

  @override
  String get outingLeaving => 'الخروج';

  @override
  String get outingBack => 'العودة';

  @override
  String get outingNoVideo => 'لا يوجد فيديو';

  @override
  String get outingStillOut => 'ما زال بالخارج';

  @override
  String get outingsNone => 'لم يخرج الحصان من المربط بعد اليوم.';

  @override
  String get activeTime => 'وقت النشاط';

  @override
  String hoursTotal(String hours) {
    return '$hours ساعة';
  }

  @override
  String goalHours(String hours) {
    return 'الهدف $hours س';
  }

  @override
  String get goalMet => 'تحقّق';

  @override
  String get goalNotYet => 'ليس بعد';

  @override
  String get careTitle => 'الرعاية اليومية';

  @override
  String get careDescription =>
      'كل زيارة للسائس إلى المربط، مسجّلة من دخوله حتى خروجه.';

  @override
  String get careNone => 'لم تُسجَّل أي زيارة للسائس بعد اليوم.';

  @override
  String get boxEntries => 'زيارات المربط';

  @override
  String careOf(int done, int scheduled) {
    return 'تم $done من $scheduled';
  }

  @override
  String get timeInBox => 'الوقت في المربط';

  @override
  String get openReportByDate => 'فتح تقرير حسب التاريخ';

  @override
  String get noReports => 'لا توجد تقارير بعد';

  @override
  String dayMean(int days) {
    return 'متوسط $days أيام';
  }

  @override
  String get today => 'اليوم';

  @override
  String reportRowSemantics(String date, String title, String percent) {
    return '$date: $title، $percent. فتح التقرير';
  }

  @override
  String get pickReportHelp => 'فتح تقرير';

  @override
  String get pickReportConfirm => 'فتح';

  @override
  String get backToReports => 'العودة إلى التقارير';

  @override
  String get vitality => 'الحيوية';

  @override
  String reportSentence(String name, String mood, String when) {
    return '«كان $name $mood $when.»';
  }

  @override
  String get whenToday => 'اليوم';

  @override
  String get whenYesterday => 'أمس';

  @override
  String whenOn(String day) {
    return 'يوم $day';
  }

  @override
  String get pillarHydration => 'الترطيب';

  @override
  String get pillarNutrition => 'التغذية';

  @override
  String get pillarMovement => 'الحركة';

  @override
  String get pillarCare => 'الرعاية';

  @override
  String get movementActive => 'نشِط';

  @override
  String get movementSteady => 'معتدل';

  @override
  String get movementRested => 'مرتاح';

  @override
  String careVisits(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'زيارة',
      many: 'زيارة',
      few: 'زيارات',
      two: 'زيارتان',
      one: 'زيارة',
      zero: 'زيارة',
    );
    return '$_temp0';
  }

  @override
  String drinksCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count مرة شرب',
      many: '$count مرة شرب',
      few: '$count مرات شرب',
      two: 'مرتا شرب',
      one: 'مرة شرب',
      zero: 'لا شرب',
    );
    return '$_temp0';
  }

  @override
  String mealsCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count مرة',
      many: '$count مرة',
      few: '$count مرات',
      two: 'مرتان',
      one: 'مرة واحدة',
      zero: 'لا مرات',
    );
    return '$_temp0';
  }

  @override
  String get reportVideos => 'الفيديوهات';

  @override
  String videosCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count فيديو',
      many: '$count فيديو',
      few: '$count فيديوهات',
      two: 'فيديوهان',
      one: 'فيديو واحد',
      zero: 'لا فيديو',
    );
    return '$_temp0';
  }

  @override
  String get videosNone => 'لا توجد فيديوهات محفوظة لهذا اليوم.';

  @override
  String get videoCare => 'زيارة السائس';

  @override
  String get videoGroupOutings => 'خارج المربط';

  @override
  String get videoOut => 'خرج من المربط';

  @override
  String get videoIn => 'عاد إلى المربط';

  @override
  String get copyLink => 'نسخ الرابط';

  @override
  String get linkCopied => 'تم نسخ الرابط';

  @override
  String get watchVideo => 'مشاهدة الفيديو';

  @override
  String get narrativeRestlessTitle => 'قلق وكثير التمرّغ';

  @override
  String get narrativeRestlessMood => 'قلقًا، ويتمرّغ أكثر من المعتاد';

  @override
  String get narrativeLightOnWaterTitle => 'شُرب قليل';

  @override
  String get narrativeLightOnWaterMood => 'مُقِلًّا بعض الشيء في شرب الماء';

  @override
  String get narrativeOffFeedTitle => 'عازف عن العلف';

  @override
  String get narrativeOffFeedMood => 'انتقائيًا عند المعلف';

  @override
  String get narrativeNoCareTitle => 'بلا زيارة من السائس';

  @override
  String get narrativeNoCareMood => 'بلا زيارة من السائس';

  @override
  String get narrativeLongOutingTitle => 'يوم طويل في الخارج';

  @override
  String get narrativeLongOutingMood => 'خارج المربط معظم اليوم';

  @override
  String get narrativeHighEnergyTitle => 'يوم نشيط';

  @override
  String get narrativeHighEnergyMood => 'نشيطًا كثير الحركة';

  @override
  String get narrativeDeepRestTitle => 'راحة عميقة وهدوء';

  @override
  String get narrativeDeepRestMood => 'مرتاحًا تمامًا وهادئًا في مربطه';

  @override
  String get narrativeVibrantTitle => 'حيوي وهادئ';

  @override
  String get narrativeVibrantMood => 'مفعمًا بالحيوية، هادئًا، وفي أفضل حالاته';

  @override
  String get narrativeSettledTitle => 'مستقر وثابت';

  @override
  String get narrativeSettledMood => 'مستقرًا وثابتًا وراضيًا';

  @override
  String get narrativeQuietTitle => 'يوم أهدأ';

  @override
  String get narrativeQuietMood => 'أهدأ من المعتاد';

  @override
  String get narrativeUnseenTitle => 'بعيد عن الكاميرا';

  @override
  String get narrativeUnseenMood => 'بعيدًا عن نظر كاميرا المربط';

  @override
  String get drawerAcademy => 'الأكاديمية';

  @override
  String get academyTitle => 'أكاديمية HCS';

  @override
  String tourStepOf(int index, int count) {
    return 'الخطوة $index من $count';
  }

  @override
  String get tourStart => 'لنبدأ';

  @override
  String get tourNext => 'التالي';

  @override
  String get tourBack => 'رجوع';

  @override
  String get tourFinish => 'إنهاء';

  @override
  String get tourShowMe => 'أرِني';

  @override
  String get tourEnd => 'إنهاء الجولة';

  @override
  String get tourSkip => 'تخطي';

  @override
  String get tourDoIt => 'انقر على الزر المضيء';

  @override
  String tourWelcomeTitle(String name) {
    return 'أهلاً، $name';
  }

  @override
  String get tourWelcomeBody =>
      'جولة سريعة في إسطبلك لمدة دقيقة. أنهِها متى شئت.';

  @override
  String get tourStageTitle => 'ساحة إسطبلك';

  @override
  String get tourStageBody =>
      'حصانك حيّاً بتقنية ثلاثية الأبعاد. اسحب للتجوّل وباعِد إصبعيك للتقريب. جرّب:';

  @override
  String get tourTapOnce => 'انقر مرة واحدة';

  @override
  String get tourTapOnceResult => 'يهزّ رأسه';

  @override
  String get tourTapTwice => 'انقر مرتين بسرعة';

  @override
  String get tourTapTwiceResult => 'ينتصب على قائمتيه';

  @override
  String get tourPracticeDone => 'أحسنت! هكذا يجيبك حصانك.';

  @override
  String get tourPracticeLocked => 'جرّب الحركتين لتتابع';

  @override
  String get tourCardTitle => 'بطاقة الحصان';

  @override
  String get tourCardBody => 'الاسم والمربط. اسحب للتبديل بين الخيول.';

  @override
  String get tourTranslatorTitle => 'مترجم الحصان';

  @override
  String get tourTranslatorBody =>
      'تخمين طريف لكل صهيل، لا نصيحة صحية. انقر لرؤيتها كلها.';

  @override
  String get tourSoundTitle => 'أصوات الإسطبل';

  @override
  String get tourSoundBody => 'شغّل الصوت أو أوقفه. يُحفظ اختيارك.';

  @override
  String get tourEnterTitle => 'افتح لوحة المتابعة';

  @override
  String get tourEnterBody => 'انقر «فتح لوحة المتابعة» لترى يوم حصانك.';

  @override
  String get tourCameraTitle => 'الكاميرا المباشرة';

  @override
  String get tourCameraBody => 'حصانك الآن. انقر «ملء الشاشة» لنظرة أقرب.';

  @override
  String get tourWellnessTitle => 'درجة اليوم';

  @override
  String get tourWellnessBody => 'الماء والعلف والحركة والرعاية في رقم واحد.';

  @override
  String get tourVitalsTitle => 'المؤشرات الأربعة';

  @override
  String get tourVitalsBody => 'انقر على أيٍّ منها لترى كل حدث وفيديو وهدفه.';

  @override
  String get tourBehaviourTitle => 'السلوك خلال اليوم';

  @override
  String get tourBehaviourBody =>
      'اليوم منذ منتصف الليل؛ والدائرة المضيئة هي الآن. يتمرّغ أكثر من المعتاد؟ أخبر HCS.';

  @override
  String get tourReportsTabTitle => 'التقارير اليومية';

  @override
  String get tourReportsTabBody => 'انقر على أيقونة التقارير لتراجع ما مضى.';

  @override
  String get tourMeanTitle => 'نظرة على 7 أيام';

  @override
  String get tourMeanBody => 'متوسط الأسبوع. اقرأ أي يوم يقلّ عنه كثيراً.';

  @override
  String get tourCalendarTitle => 'أي تاريخ';

  @override
  String get tourCalendarBody => 'اختر يوماً لتفتح تقريره.';

  @override
  String get tourFeedTitle => 'افتح تقريراً';

  @override
  String get tourFeedBody => 'انقر على أحدث تقرير.';

  @override
  String get tourHomeTabTitle => 'العودة إلى الإسطبل';

  @override
  String get tourHomeTabBody =>
      'انقر على أيقونة الرئيسية. هذا الشريط يوصلك إلى أي مكان.';

  @override
  String get tourMenuTitle => 'القائمة';

  @override
  String get tourMenuBody => 'حسابك وإعداداتك. انقر لفتحها.';

  @override
  String get tourFinishTitle => 'أنت جاهز';

  @override
  String get tourFinishBody => 'استمتع بخيولك.';

  @override
  String get tourLanguageTitle => 'اختر لغتك';

  @override
  String get tourLanguageBody => 'للجولة وللتطبيق. غيّرها متى شئت من القائمة.';

  @override
  String get tourReportDayTitle => 'تقرير كل يوم';

  @override
  String get tourReportDayBody => 'جاهز عند منتصف الليل، مع إشعار.';

  @override
  String get tourReportVitalityTitle => 'درجة اليوم';

  @override
  String get tourReportVitalityBody => 'حلقة واحدة وسطر عن حال حصانك.';

  @override
  String get tourReportPillarsTitle => 'الركائز الأربع';

  @override
  String get tourReportPillarsBody =>
      'الماء والعلف والحركة والرعاية، كلٌّ مقارنةً بهدفه.';

  @override
  String get tourReportMomentsTitle => 'الفيديوهات';

  @override
  String get tourReportMomentsBody =>
      'كل شربة ووجبة وزيارة وخروج. انقر للمشاهدة؛ ولكلٍّ رابط للمشاركة.';

  @override
  String get tourReportBackTitle => 'العودة إلى التقارير';

  @override
  String get tourReportBackBody => 'انقر على الرجوع.';

  @override
  String get tourDrawerProfileBody => 'اسمك وبريدك وعضويتك.';

  @override
  String get tourDrawerAcademyBody => 'أعد هذه الجولة متى شئت.';

  @override
  String get tourDrawerLanguageBody => 'غيّر لغة التطبيق.';

  @override
  String get tourDrawerAppearanceBody => 'داكن، أو فاتح، أو حسب هاتفك.';

  @override
  String get tourDrawerPrivacyBody => 'كيف تحمي HCS بياناتك.';

  @override
  String get tourDrawerLogOutBody => 'تسجيل الخروج من هذا الهاتف.';

  @override
  String get reportShare => 'مشاركة أو تنزيل';

  @override
  String get reportSharePdf => 'مشاركة كملف PDF';

  @override
  String get reportSharePdfDetail =>
      'أرسله عبر واتساب أو البريد الإلكتروني أو أي تطبيق آخر';

  @override
  String get reportSavePdf => 'تنزيل أو طباعة';

  @override
  String get reportSavePdfDetail => 'احفظ ملف PDF على هاتفك، أو اطبعه';

  @override
  String get reportPdfFailed => 'تعذّر تجهيز ملف PDF للتقرير. حاول مرة أخرى.';

  @override
  String get reportPdfTitle => 'التقرير اليومي';

  @override
  String reportPdfPrepared(String when) {
    return 'أعدّه HCS في $when';
  }

  @override
  String get tourReportShareTitle => 'مشاركة أو تنزيل';

  @override
  String get tourReportShareBody =>
      'أرسله ملف PDF إلى طبيبك البيطري أو مدرّبك، أو اطبعه.';

  @override
  String get playRecording => 'تشغيل';

  @override
  String get pauseRecording => 'إيقاف مؤقت';

  @override
  String get drawerSupport => 'الدعم';

  @override
  String get tourDrawerSupportBody => 'تحدّث مع فريق HCS هنا مباشرة.';

  @override
  String get supportTitle => 'دعم HCS';

  @override
  String get supportTyping => 'يكتب…';

  @override
  String get supportTypingLabel => 'دعم HCS يكتب الآن';

  @override
  String get supportEmpty =>
      'كيف يمكننا مساعدتك؟ اكتب إلى دعم HCS بخصوص خيولك أو عضويتك أو التطبيق، وسيرد عليك الفريق هنا.';

  @override
  String get supportHint => 'رسالة';

  @override
  String get supportSend => 'أرسل';

  @override
  String get supportSendFailed => 'تعذّر إرسال رسالتك. حاول مرة أخرى.';

  @override
  String get supportYou => 'أنت';

  @override
  String get supportYesterday => 'أمس';

  @override
  String get supportReply => 'رد';

  @override
  String get supportCopy => 'نسخ';

  @override
  String get supportCopied => 'تم نسخ الرسالة';

  @override
  String get supportCancelReply => 'إلغاء الرد';

  @override
  String get supportRetry => 'حاول مرة أخرى';

  @override
  String get supportDelete => 'حذف';

  @override
  String get supportReactFailed => 'تعذّر حفظ تفاعلك. حاول مرة أخرى.';

  @override
  String get supportStatusSending => 'جارٍ الإرسال';

  @override
  String get supportStatusSent => 'تم الإرسال';

  @override
  String get supportStatusDelivered => 'تم التسليم';

  @override
  String get supportStatusSeen => 'تمت المشاهدة';

  @override
  String get supportStatusFailed => 'لم تُرسل. انقر للمحاولة مرة أخرى.';

  @override
  String get supportAttach => 'إرسال صورة أو فيديو';

  @override
  String get supportFromLibrary => 'صورة أو فيديو من مكتبتك';

  @override
  String get supportTakePhoto => 'التقاط صورة';

  @override
  String get supportPhoto => 'صورة';

  @override
  String get supportVideo => 'فيديو';

  @override
  String get supportCaptionHint => 'أضف رسالة (اختياري)';

  @override
  String supportFileTooBig(String size) {
    return 'حجم هذا الملف $size. يمكن أن يصل حجم الصور والفيديوهات إلى 5 ميغابايت.';
  }

  @override
  String get supportFileNotMedia => 'يمكن إرسال الصور والفيديوهات فقط.';

  @override
  String get supportFileUnreadable => 'تعذّر فتح هذا الملف. جرّب ملفًا آخر.';

  @override
  String get supportPhotoFailed => 'تعذّر تحميل هذه الصورة.';

  @override
  String get supportPlayVideo => 'تشغيل الفيديو';

  @override
  String supportReactWith(String emoji) {
    return 'تفاعل بـ $emoji';
  }

  @override
  String get supportChannel => 'رسائل دعم HCS';

  @override
  String get horseAlertsChannel => 'يوم حصانك';

  @override
  String supportUnread(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count رسالة غير مقروءة من دعم HCS',
      few: '$count رسائل غير مقروءة من دعم HCS',
      two: 'رسالتان غير مقروءتين من دعم HCS',
      one: 'رسالة واحدة غير مقروءة من دعم HCS',
    );
    return '$_temp0';
  }

  @override
  String get profileDeleteAccount => 'حذف الحساب';

  @override
  String get deleteAccountTitle => 'حذف حسابك؟';

  @override
  String get deleteAccountMessage =>
      'سيُحذف حسابك ولن تتمكن من تسجيل الدخول بعد الآن، ولن يتلقى هذا الهاتف إشعارات. تبقى خيولك في رعاية HCS. يحتفظ HCS بحسابك لمدة 10 أيام في حال طلبت استعادته، وبعدها يُحذف نهائيًا. أدخل كلمة المرور للتأكيد.';

  @override
  String get deleteAccountPassword => 'كلمة المرور';

  @override
  String get deleteAccountConfirm => 'حذف';

  @override
  String get deleteAccountKeep => 'الإبقاء على الحساب';

  @override
  String get deleteAccountWrongPassword => 'كلمة المرور غير صحيحة.';

  @override
  String deleteAccountTriesLeft(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: 'بقيت $count محاولات',
      two: 'بقيت محاولتان',
      one: 'بقيت محاولة واحدة',
    );
    return 'كلمة المرور غير صحيحة. $_temp0، ثم يتوقف الحذف لمدة ساعة.';
  }

  @override
  String deleteAccountLocked(String time) {
    return 'محاولات خاطئة كثيرة. يمكنك المحاولة مرة أخرى بعد $time.';
  }

  @override
  String get deleteAccountAdmin =>
      'هذا حساب مسؤول. تُحذف حسابات المسؤولين من موقع الإدارة، وليس من التطبيق.';

  @override
  String get deleteAccountFailed =>
      'تعذّر حذف حسابك. تحقق من اتصالك وحاول مرة أخرى.';

  @override
  String get accountDeleted =>
      'تم حذف حسابك. تواصل مع HCS خلال 10 أيام لاستعادته، وبعدها يُحذف نهائيًا.';
}
