import 'dart:async';

import 'package:device_preview/device_preview.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:intl/intl.dart';

import 'data/api/api_services.dart';
import 'l10n/app_localizations.dart';
import 'models/app_language.dart';
import 'models/horse.dart';
import 'models/member.dart';
import 'navigation/app_router.dart';
import 'navigation/app_routes.dart';
import 'navigation/route_visibility.dart';
import 'services/app_preferences.dart';
import 'services/app_tour.dart';
import 'services/auth_scope.dart';
import 'services/firebase_phone_push.dart';
import 'services/horse_alerts.dart';
import 'services/language_controller.dart';
import 'services/member_scope.dart';
import 'services/stall_requests.dart';
import 'services/support_alerts.dart';
import 'services/support_inbox.dart';
import 'services/theme_controller.dart';
import 'services/vital_guides.dart';
import 'theme/app_colors.dart';
import 'theme/app_theme.dart';
import 'widgets/screen_scale.dart';
import 'widgets/tour_overlay.dart';
import 'widgets/tour_target.dart';

// DevicePreview wraps the app in a fake phone frame for previewing on a
// desktop or in a browser. It must never turn on for a real phone/tablet
// build, or the app would show a phone-inside-a-phone on real hardware.
final bool _showDevicePreview =
    kIsWeb ||
    defaultTargetPlatform == TargetPlatform.windows ||
    defaultTargetPlatform == TargetPlatform.macOS ||
    defaultTargetPlatform == TargetPlatform.linux;

/// The app is used upright only: turning the phone leaves it as it is. The
/// platform files say the same (AndroidManifest's screenOrientation, Info.plist's
/// supported orientations), so it holds from the first frame as well.
Future<void> lockToPortrait() =>
    SystemChrome.setPreferredOrientations([DeviceOrientation.portraitUp]);

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await lockToPortrait();
  // Month and weekday names in Arabic and Hebrew (lib/utils/formatters.dart);
  // without this they fall back to English on a real phone.
  await Future.wait([
    initializeDateFormatting('ar'),
    initializeDateFormatting('he'),
    initializeDateFormatting('en'),
  ]);
  // Figures stay in the digits the rest of the app writes them in, rather
  // than dates alone switching to Arabic-Indic ones.
  DateFormat.useNativeDigitsByDefaultFor('ar', false);
  // Open in the language the app was last in here, before anyone signs in.
  final language = await AppPreferences.language() ?? AppLanguage.english;
  // And light or dark as last picked here; the stable's own dark until then.
  final themeMode = await AppPreferences.themeMode() ?? ThemeMode.dark;
  // HCS's API on the live server (see data/api/api_config.dart).
  final services = ApiServices();
  final router = AppRouter(
    repository: services.repository,
    authService: services.auth,
  );
  runApp(
    DevicePreview(
      enabled: !kReleaseMode && _showDevicePreview,
      builder: (context) => MyApp(
        router: router,
        initialLanguage: language,
        initialThemeMode: themeMode,
      ),
    ),
  );
}

class MyApp extends StatefulWidget {
  const MyApp({
    super.key,
    required this.router,
    this.initialLanguage = AppLanguage.english,
    this.initialThemeMode = ThemeMode.dark,
    this.supportAlerts,
    this.phonePush,
  });

  /// Builds every page, and the services they run on.
  final AppRouter router;

  /// The language to open in, until a member signs in with theirs.
  final AppLanguage initialLanguage;

  /// Light, dark or the phone's own, as last picked on this phone.
  final ThemeMode initialThemeMode;

  /// The phone's notifications for support's answers; the phone's own
  /// unless a test gives others.
  final SupportAlerts? supportAlerts;

  /// HCS's notifications about the member's horses; Firebase's unless a
  /// test gives others.
  final PhonePush? phonePush;

  @override
  State<MyApp> createState() => _MyAppState();
}

class _MyAppState extends State<MyApp> {
  final _navigator = GlobalKey<NavigatorState>();
  final _messenger = GlobalKey<ScaffoldMessengerState>();
  StreamSubscription<void>? _sessionEnded;
  StreamSubscription<Member>? _members;
  StreamSubscription<void>? _supportPushes;

  /// The signed-in member as HCS last told the app; see [MemberScope].
  Member? _member;
  late final LanguageController _languages = LanguageController(
    auth: widget.router.authService,
    initial: widget.initialLanguage,
  )..addListener(_rebuildAll);
  late final ThemeController _themes = ThemeController(
    initial: widget.initialThemeMode,
  )..addListener(_rebuildAll);

  /// The Academy's guided tour, which carries on from page to page.
  final _tour = AppTour();

  /// The four vitals' goals and sources, as HCS sets them, live.
  late final VitalGuides _vitalGuides = VitalGuides(
    repository: widget.router.repository,
    auth: widget.router.authService,
  );

  /// The horse a tapped notification asks for, for the stable to open.
  final _stallRequests = StallRequests();

  /// Support's unread answers: the red counters, and a notification when a
  /// new one arrives. Tapping the notification opens the chat.
  late final SupportInbox _support = SupportInbox(
    repository: widget.router.repository,
    auth: widget.router.authService,
    alerts: widget.supportAlerts ?? PhoneSupportAlerts(),
    strings: () => lookupAppLocalizations(_languages.locale),
    openChat: _openSupportAlert,
    phoneNotified: () => _horseAlerts.reachesPhone,
  );

  /// HCS's notifications to the phone through Firebase, about the member's
  /// horses and support's answers; a test's own, if it gives one.
  late final PhonePush _push =
      widget.phonePush ??
      FirebasePhonePush(
        channelName: () =>
            lookupAppLocalizations(_languages.locale).horseAlertsChannel,
        supportChannelName: () =>
            lookupAppLocalizations(_languages.locale).supportChannel,
      );

  /// HCS's notifications about the member's horses (a vital at 100%, the
  /// daily report ready), which the phone shows even while the app is
  /// closed. Tapping one opens the horse it is about.
  late final HorseAlerts _horseAlerts = HorseAlerts(
    repository: widget.router.repository,
    auth: widget.router.authService,
    push: _push,
    open: _openHorseAlert,
  );

  @override
  void initState() {
    super.initState();
    _support.start();
    _vitalGuides.start();
    unawaited(_horseAlerts.start());
    // Support's answers HCS sent while the app was away open the chat when
    // tapped, as the app's own notification of one does.
    _supportPushes = _push.supportTapped.listen(
      (_) => _support.notificationTapped(),
    );
    unawaited(
      _push.supportTappedAtLaunch().then((tapped) {
        if (tapped && mounted) _support.notificationTapped();
      }),
    );
    _members = widget.router.authService.member.listen(
      (member) => setState(() => _member = member),
    );
    _sessionEnded = widget.router.authService.sessionEnded.listen(
      (_) => _onSessionEnded(),
    );
  }

  @override
  void dispose() {
    _sessionEnded?.cancel();
    _members?.cancel();
    _supportPushes?.cancel();
    _languages
      ..removeListener(_rebuildAll)
      ..dispose();
    _themes
      ..removeListener(_rebuildAll)
      ..dispose();
    _tour.dispose();
    _stallRequests.dispose();
    _support.dispose();
    _vitalGuides.dispose();
    _horseAlerts.dispose();
    super.dispose();
  }

  /// A vital at 100% opens the horse's dashboard; a report, its reports.
  ///
  /// Wherever the member was, they are taken back out to the stable first
  /// (any menu, sheet or other horse's pages closed), and the stable goes
  /// into the horse's stall, so back from it is the stable, as always. A
  /// tour under way is called off: the member has gone elsewhere.
  void _openHorseAlert(HorseAlert alert, Horse horse, Member member) {
    _tour.cancel();
    _navigator.currentState?.popUntil((route) => route.isFirst);
    _stallRequests.open(
      StallRequest(
        horseId: horse.id,
        toReports: alert.kind == HorseAlertKind.report,
      ),
    );
  }

  /// Support's answer opens the chat over whatever the member was on, to
  /// come back to; a tour under way is called off.
  void _openSupportAlert() {
    _tour.cancel();
    _navigator.currentState?.openSupport();
  }

  /// A new language is a new locale for the app, and also a change in how
  /// every piece of text is set (see [Typesetting] and [_appBuilder]); a new
  /// theme is a new [AppColors.palette], which every widget draws from. No
  /// widget hears about either on its own, so every widget is built again,
  /// not only the ones that read the locale or the theme.
  void _rebuildAll() {
    if (!mounted) return;
    setState(() {});
    void rebuild(Element element) {
      element.markNeedsBuild();
      element.visitChildren(rebuild);
    }

    (context as Element).visitChildren(rebuild);
  }

  /// HCS signed the member out (deactivated, password reset, or the
  /// session ran out): back to the portal, wherever they were.
  void _onSessionEnded() {
    _tour.cancel();
    _stallRequests.clear();
    _navigator.currentState?.returnToLogin();
    final context = _navigator.currentContext;
    if (context == null) return;
    _messenger.currentState?.showSnackBar(
      SnackBar(
        backgroundColor: AppColors.surfaceContainerHigh,
        content: Text(
          AppLocalizations.of(context).signedOutByHcs,
          style: TextStyle(color: AppColors.onSurfaceVariant),
        ),
      ),
    );
  }

  /// Builds the app with [DevicePreview], drawn to the size of the screen
  /// (see [ScreenScale]), the phone's bars in the theme's colours and, while
  /// the app is in Arabic, slightly larger text: Arabic
  /// reads smaller than Latin at the same point size, so every size is
  /// scaled up a little. The member's own text-size setting is kept and
  /// multiplied, not replaced.
  Widget _appBuilder(BuildContext context, Widget? child) {
    final app = AnnotatedRegion<SystemUiOverlayStyle>(
      value: systemBarsFor(_themes.palette),
      child: DevicePreview.appBuilder(
        context,
        // Inside the preview, so it scales for the device being previewed.
        ScreenScale(
          // Over the navigator, so the tour stays put as the pages change.
          child: TourOverlay(
            tour: _tour,
            child: child ?? const SizedBox.shrink(),
          ),
        ),
      ),
    );
    if (_languages.current != AppLanguage.arabic) return app;
    final media = MediaQuery.of(context);
    final base = media.textScaler.scale(14) / 14;
    if (base <= 0) return app;
    return MediaQuery(
      data: media.copyWith(textScaler: TextScaler.linear(base * 1.12)),
      child: app,
    );
  }

  @override
  Widget build(BuildContext context) {
    return AuthScope(
      auth: widget.router.authService,
      child: LanguageScope(
        controller: _languages,
        child: MemberScope(
          member: _member,
          child: ThemeScope(
            controller: _themes,
            child: TourScope(
              tour: _tour,
              child: StallRequestsScope(
                requests: _stallRequests,
                child: SupportInboxScope(
                  inbox: _support,
                  child: VitalGuidesScope(
                    guides: _vitalGuides,
                    child: MaterialApp(
                      onGenerateTitle: (context) =>
                          AppLocalizations.of(context).appTitle,
                      navigatorKey: _navigator,
                      scaffoldMessengerKey: _messenger,
                      debugShowCheckedModeBanner: false,
                      theme: appTheme(_themes.palette),
                      // The app's own widgets change palette at once, so Material's
                      // follow them rather than fading across.
                      themeAnimationStyle: AnimationStyle.noAnimation,
                      locale: _languages.locale,
                      supportedLocales: AppLocalizations.supportedLocales,
                      localizationsDelegates:
                          AppLocalizations.localizationsDelegates,
                      builder: _appBuilder,
                      navigatorObservers: [routeVisibility],
                      home: widget.router.home(),
                      onGenerateRoute: widget.router.onGenerateRoute,
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
