import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:intl/intl.dart' as intl;

import 'app_localizations_ar.dart';
import 'app_localizations_en.dart';
import 'app_localizations_he.dart';

// ignore_for_file: type=lint

/// Callers can lookup localized strings with an instance of AppLocalizations
/// returned by `AppLocalizations.of(context)`.
///
/// Applications need to include `AppLocalizations.delegate()` in their app's
/// `localizationDelegates` list, and the locales they support in the app's
/// `supportedLocales` list. For example:
///
/// ```dart
/// import 'l10n/app_localizations.dart';
///
/// return MaterialApp(
///   localizationsDelegates: AppLocalizations.localizationsDelegates,
///   supportedLocales: AppLocalizations.supportedLocales,
///   home: MyApplicationHome(),
/// );
/// ```
///
/// ## Update pubspec.yaml
///
/// Please make sure to update your pubspec.yaml to include the following
/// packages:
///
/// ```yaml
/// dependencies:
///   # Internationalization support.
///   flutter_localizations:
///     sdk: flutter
///   intl: any # Use the pinned version from flutter_localizations
///
///   # Rest of dependencies
/// ```
///
/// ## iOS Applications
///
/// iOS applications define key application metadata, including supported
/// locales, in an Info.plist file that is built into the application bundle.
/// To configure the locales supported by your app, you’ll need to edit this
/// file.
///
/// First, open your project’s ios/Runner.xcworkspace Xcode workspace file.
/// Then, in the Project Navigator, open the Info.plist file under the Runner
/// project’s Runner folder.
///
/// Next, select the Information Property List item, select Add Item from the
/// Editor menu, then select Localizations from the pop-up menu.
///
/// Select and expand the newly-created Localizations item then, for each
/// locale your application supports, add a new item and select the locale
/// you wish to add from the pop-up menu in the Value field. This list should
/// be consistent with the languages listed in the AppLocalizations.supportedLocales
/// property.
abstract class AppLocalizations {
  AppLocalizations(String locale)
    : localeName = intl.Intl.canonicalizedLocale(locale.toString());

  final String localeName;

  static AppLocalizations of(BuildContext context) {
    return Localizations.of<AppLocalizations>(context, AppLocalizations)!;
  }

  static const LocalizationsDelegate<AppLocalizations> delegate =
      _AppLocalizationsDelegate();

  /// A list of this localizations delegate along with the default localizations
  /// delegates.
  ///
  /// Returns a list of localizations delegates containing this delegate along with
  /// GlobalMaterialLocalizations.delegate, GlobalCupertinoLocalizations.delegate,
  /// and GlobalWidgetsLocalizations.delegate.
  ///
  /// Additional delegates can be added by appending to this list in
  /// MaterialApp. This list does not have to be used at all if a custom list
  /// of delegates is preferred or required.
  static const List<LocalizationsDelegate<dynamic>> localizationsDelegates =
      <LocalizationsDelegate<dynamic>>[
        delegate,
        GlobalMaterialLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
      ];

  /// A list of this localizations delegate's supported locales.
  static const List<Locale> supportedLocales = <Locale>[
    Locale('ar'),
    Locale('en'),
    Locale('he'),
  ];

  /// No description provided for @appTitle.
  ///
  /// In en, this message translates to:
  /// **'HCS'**
  String get appTitle;

  /// No description provided for @signedOutByHcs.
  ///
  /// In en, this message translates to:
  /// **'HCS has signed you out. Sign in again to continue.'**
  String get signedOutByHcs;

  /// No description provided for @tryAgain.
  ///
  /// In en, this message translates to:
  /// **'TRY AGAIN'**
  String get tryAgain;

  /// No description provided for @retry.
  ///
  /// In en, this message translates to:
  /// **'RETRY'**
  String get retry;

  /// No description provided for @notUpToDate.
  ///
  /// In en, this message translates to:
  /// **'Not up to date. {reason}'**
  String notUpToDate(String reason);

  /// No description provided for @menu.
  ///
  /// In en, this message translates to:
  /// **'Menu'**
  String get menu;

  /// No description provided for @close.
  ///
  /// In en, this message translates to:
  /// **'Close'**
  String get close;

  /// No description provided for @errorWrongCredentials.
  ///
  /// In en, this message translates to:
  /// **'That email and password do not match a member.'**
  String get errorWrongCredentials;

  /// No description provided for @errorBadEmail.
  ///
  /// In en, this message translates to:
  /// **'Enter the email address HCS has on file.'**
  String get errorBadEmail;

  /// No description provided for @errorTooManyAttempts.
  ///
  /// In en, this message translates to:
  /// **'Too many attempts. Wait a minute and try again.'**
  String get errorTooManyAttempts;

  /// No description provided for @errorUnreachable.
  ///
  /// In en, this message translates to:
  /// **'Cannot reach the stable. Check your connection.'**
  String get errorUnreachable;

  /// No description provided for @errorHorseGone.
  ///
  /// In en, this message translates to:
  /// **'This horse is no longer in your stable.'**
  String get errorHorseGone;

  /// No description provided for @errorUnknown.
  ///
  /// In en, this message translates to:
  /// **'Something went wrong at the stable. Try again.'**
  String get errorUnknown;

  /// No description provided for @errorNoApp.
  ///
  /// In en, this message translates to:
  /// **'No app on this phone could open {target}.'**
  String errorNoApp(String target);

  /// No description provided for @loginEmailLabel.
  ///
  /// In en, this message translates to:
  /// **'EMAIL'**
  String get loginEmailLabel;

  /// No description provided for @loginEmailHint.
  ///
  /// In en, this message translates to:
  /// **'Enter your email'**
  String get loginEmailHint;

  /// No description provided for @loginEmailMissing.
  ///
  /// In en, this message translates to:
  /// **'Enter your email address.'**
  String get loginEmailMissing;

  /// No description provided for @loginPasswordLabel.
  ///
  /// In en, this message translates to:
  /// **'PASSWORD'**
  String get loginPasswordLabel;

  /// No description provided for @loginPasswordHint.
  ///
  /// In en, this message translates to:
  /// **'Enter your password'**
  String get loginPasswordHint;

  /// No description provided for @loginPasswordMissing.
  ///
  /// In en, this message translates to:
  /// **'Enter your password.'**
  String get loginPasswordMissing;

  /// No description provided for @rememberMe.
  ///
  /// In en, this message translates to:
  /// **'Remember me'**
  String get rememberMe;

  /// No description provided for @forgotPassword.
  ///
  /// In en, this message translates to:
  /// **'Forgot password?'**
  String get forgotPassword;

  /// No description provided for @signIn.
  ///
  /// In en, this message translates to:
  /// **'SIGN IN'**
  String get signIn;

  /// No description provided for @signingIn.
  ///
  /// In en, this message translates to:
  /// **'SIGNING IN…'**
  String get signingIn;

  /// No description provided for @showPassword.
  ///
  /// In en, this message translates to:
  /// **'Show password'**
  String get showPassword;

  /// No description provided for @hidePassword.
  ///
  /// In en, this message translates to:
  /// **'Hide password'**
  String get hidePassword;

  /// No description provided for @forgotTitle.
  ///
  /// In en, this message translates to:
  /// **'Forgot your password?'**
  String get forgotTitle;

  /// No description provided for @forgotEmailMessage.
  ///
  /// In en, this message translates to:
  /// **'Enter the email address HCS has on file for you and we will send you a 6-digit code.'**
  String get forgotEmailMessage;

  /// No description provided for @forgotSendCode.
  ///
  /// In en, this message translates to:
  /// **'SEND CODE'**
  String get forgotSendCode;

  /// No description provided for @forgotSending.
  ///
  /// In en, this message translates to:
  /// **'SENDING…'**
  String get forgotSending;

  /// No description provided for @forgotCodeTitle.
  ///
  /// In en, this message translates to:
  /// **'Check your email'**
  String get forgotCodeTitle;

  /// No description provided for @forgotCodeMessage.
  ///
  /// In en, this message translates to:
  /// **'We sent a 6-digit code to {email}. It works for 10 minutes.'**
  String forgotCodeMessage(String email);

  /// No description provided for @forgotCodeHint.
  ///
  /// In en, this message translates to:
  /// **'6-digit code'**
  String get forgotCodeHint;

  /// No description provided for @forgotCodeMissing.
  ///
  /// In en, this message translates to:
  /// **'Enter the 6-digit code from the email.'**
  String get forgotCodeMissing;

  /// No description provided for @forgotCodeWrong.
  ///
  /// In en, this message translates to:
  /// **'That code is wrong or has expired.'**
  String get forgotCodeWrong;

  /// No description provided for @forgotContinue.
  ///
  /// In en, this message translates to:
  /// **'CONTINUE'**
  String get forgotContinue;

  /// No description provided for @forgotChecking.
  ///
  /// In en, this message translates to:
  /// **'CHECKING…'**
  String get forgotChecking;

  /// No description provided for @forgotResend.
  ///
  /// In en, this message translates to:
  /// **'Send a new code'**
  String get forgotResend;

  /// No description provided for @forgotResent.
  ///
  /// In en, this message translates to:
  /// **'A new code is on its way.'**
  String get forgotResent;

  /// No description provided for @forgotWrongEmail.
  ///
  /// In en, this message translates to:
  /// **'Wrong email?'**
  String get forgotWrongEmail;

  /// No description provided for @forgotNewTitle.
  ///
  /// In en, this message translates to:
  /// **'Choose a new password'**
  String get forgotNewTitle;

  /// No description provided for @forgotNewMessage.
  ///
  /// In en, this message translates to:
  /// **'Use at least {count} characters.'**
  String forgotNewMessage(int count);

  /// No description provided for @forgotNewPasswordHint.
  ///
  /// In en, this message translates to:
  /// **'New password'**
  String get forgotNewPasswordHint;

  /// No description provided for @forgotConfirmHint.
  ///
  /// In en, this message translates to:
  /// **'Confirm new password'**
  String get forgotConfirmHint;

  /// No description provided for @forgotPasswordShort.
  ///
  /// In en, this message translates to:
  /// **'Use at least {count} characters.'**
  String forgotPasswordShort(int count);

  /// No description provided for @forgotPasswordMismatch.
  ///
  /// In en, this message translates to:
  /// **'The two passwords do not match.'**
  String get forgotPasswordMismatch;

  /// No description provided for @forgotSave.
  ///
  /// In en, this message translates to:
  /// **'CHANGE PASSWORD'**
  String get forgotSave;

  /// No description provided for @forgotSaving.
  ///
  /// In en, this message translates to:
  /// **'SAVING…'**
  String get forgotSaving;

  /// No description provided for @forgotDoneTitle.
  ///
  /// In en, this message translates to:
  /// **'Password changed'**
  String get forgotDoneTitle;

  /// No description provided for @forgotDoneMessage.
  ///
  /// In en, this message translates to:
  /// **'You can now sign in with your new password.'**
  String get forgotDoneMessage;

  /// No description provided for @forgotBackToSignIn.
  ///
  /// In en, this message translates to:
  /// **'BACK TO SIGN IN'**
  String get forgotBackToSignIn;

  /// No description provided for @requestAccess.
  ///
  /// In en, this message translates to:
  /// **'REQUEST ACCESS'**
  String get requestAccess;

  /// No description provided for @membershipTitle.
  ///
  /// In en, this message translates to:
  /// **'Become a member'**
  String get membershipTitle;

  /// No description provided for @membershipMessage.
  ///
  /// In en, this message translates to:
  /// **'Membership is arranged by the HCS team. Get in touch and they will set up your account and give you your sign-in details.'**
  String get membershipMessage;

  /// No description provided for @membershipEmailSubject.
  ///
  /// In en, this message translates to:
  /// **'Membership enquiry'**
  String get membershipEmailSubject;

  /// No description provided for @accessNameHint.
  ///
  /// In en, this message translates to:
  /// **'Your name'**
  String get accessNameHint;

  /// No description provided for @accessEmailHint.
  ///
  /// In en, this message translates to:
  /// **'Your email'**
  String get accessEmailHint;

  /// No description provided for @accessMessageHint.
  ///
  /// In en, this message translates to:
  /// **'Tell us:\n• How many horses?\n• Do you have cameras in the stable?\n• Is there Wi-Fi / internet?\n• Do the cameras support RTSP?'**
  String get accessMessageHint;

  /// No description provided for @accessNameMissing.
  ///
  /// In en, this message translates to:
  /// **'Enter your name.'**
  String get accessNameMissing;

  /// No description provided for @accessEmailInvalid.
  ///
  /// In en, this message translates to:
  /// **'Enter a valid email address.'**
  String get accessEmailInvalid;

  /// No description provided for @accessMessageMissing.
  ///
  /// In en, this message translates to:
  /// **'Write a short message.'**
  String get accessMessageMissing;

  /// No description provided for @accessSend.
  ///
  /// In en, this message translates to:
  /// **'SEND REQUEST'**
  String get accessSend;

  /// No description provided for @accessSending.
  ///
  /// In en, this message translates to:
  /// **'SENDING…'**
  String get accessSending;

  /// No description provided for @accessSentTitle.
  ///
  /// In en, this message translates to:
  /// **'Request sent'**
  String get accessSentTitle;

  /// No description provided for @accessSentMessage.
  ///
  /// In en, this message translates to:
  /// **'Thank you. The HCS team will be in touch with you soon.'**
  String get accessSentMessage;

  /// No description provided for @accessTooMany.
  ///
  /// In en, this message translates to:
  /// **'Too many requests from this address. Try again in a few minutes.'**
  String get accessTooMany;

  /// No description provided for @drawerProfile.
  ///
  /// In en, this message translates to:
  /// **'Profile'**
  String get drawerProfile;

  /// No description provided for @drawerLanguage.
  ///
  /// In en, this message translates to:
  /// **'Language'**
  String get drawerLanguage;

  /// No description provided for @drawerPrivacy.
  ///
  /// In en, this message translates to:
  /// **'Privacy policy'**
  String get drawerPrivacy;

  /// No description provided for @drawerLogOut.
  ///
  /// In en, this message translates to:
  /// **'Log out'**
  String get drawerLogOut;

  /// No description provided for @logOutTitle.
  ///
  /// In en, this message translates to:
  /// **'Leave the stable?'**
  String get logOutTitle;

  /// No description provided for @logOutMessage.
  ///
  /// In en, this message translates to:
  /// **'You will need to sign in again to see your horses.'**
  String get logOutMessage;

  /// No description provided for @stay.
  ///
  /// In en, this message translates to:
  /// **'Stay'**
  String get stay;

  /// No description provided for @appVersion.
  ///
  /// In en, this message translates to:
  /// **'VERSION {version}'**
  String appVersion(String version);

  /// No description provided for @profileName.
  ///
  /// In en, this message translates to:
  /// **'Name'**
  String get profileName;

  /// No description provided for @profileSignedInAs.
  ///
  /// In en, this message translates to:
  /// **'Signed in as'**
  String get profileSignedInAs;

  /// No description provided for @profileMembership.
  ///
  /// In en, this message translates to:
  /// **'Membership'**
  String get profileMembership;

  /// No description provided for @rolePrivateMember.
  ///
  /// In en, this message translates to:
  /// **'Private member'**
  String get rolePrivateMember;

  /// No description provided for @roleHcsAdmin.
  ///
  /// In en, this message translates to:
  /// **'HCS admin'**
  String get roleHcsAdmin;

  /// No description provided for @planCaring.
  ///
  /// In en, this message translates to:
  /// **'Caring Plan'**
  String get planCaring;

  /// No description provided for @planDiagnosing.
  ///
  /// In en, this message translates to:
  /// **'Diagnosing Plan'**
  String get planDiagnosing;

  /// No description provided for @memberFallbackName.
  ///
  /// In en, this message translates to:
  /// **'Member'**
  String get memberFallbackName;

  /// No description provided for @languageSheetTitle.
  ///
  /// In en, this message translates to:
  /// **'Language'**
  String get languageSheetTitle;

  /// No description provided for @languageChangeFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not switch the language. {reason}'**
  String languageChangeFailed(String reason);

  /// No description provided for @drawerAppearance.
  ///
  /// In en, this message translates to:
  /// **'Appearance'**
  String get drawerAppearance;

  /// No description provided for @appearanceSheetTitle.
  ///
  /// In en, this message translates to:
  /// **'Appearance'**
  String get appearanceSheetTitle;

  /// No description provided for @themeDark.
  ///
  /// In en, this message translates to:
  /// **'Dark'**
  String get themeDark;

  /// No description provided for @themeLight.
  ///
  /// In en, this message translates to:
  /// **'Light'**
  String get themeLight;

  /// No description provided for @themeSystem.
  ///
  /// In en, this message translates to:
  /// **'Match phone'**
  String get themeSystem;

  /// No description provided for @horsesStillLoading.
  ///
  /// In en, this message translates to:
  /// **'Your horses are still loading.'**
  String get horsesStillLoading;

  /// No description provided for @noHorsesInStable.
  ///
  /// In en, this message translates to:
  /// **'There are no horses in your stable yet.'**
  String get noHorsesInStable;

  /// No description provided for @cantReachHcs.
  ///
  /// In en, this message translates to:
  /// **'Can\'t reach HCS'**
  String get cantReachHcs;

  /// No description provided for @loadingHorses.
  ///
  /// In en, this message translates to:
  /// **'Loading your horses'**
  String get loadingHorses;

  /// No description provided for @fetchingHorses.
  ///
  /// In en, this message translates to:
  /// **'Fetching your horses from HCS.'**
  String get fetchingHorses;

  /// No description provided for @emptyChip.
  ///
  /// In en, this message translates to:
  /// **'EMPTY'**
  String get emptyChip;

  /// No description provided for @noHorsesTitle.
  ///
  /// In en, this message translates to:
  /// **'No horses yet'**
  String get noHorsesTitle;

  /// No description provided for @noHorsesMessage.
  ///
  /// In en, this message translates to:
  /// **'The yard is bedded down and waiting. Your horses appear here as soon as HCS assigns them to you.'**
  String get noHorsesMessage;

  /// No description provided for @soundOff.
  ///
  /// In en, this message translates to:
  /// **'Turn sound off'**
  String get soundOff;

  /// No description provided for @soundOn.
  ///
  /// In en, this message translates to:
  /// **'Turn sound on'**
  String get soundOn;

  /// No description provided for @previousHorse.
  ///
  /// In en, this message translates to:
  /// **'Previous horse'**
  String get previousHorse;

  /// No description provided for @nextHorse.
  ///
  /// In en, this message translates to:
  /// **'Next horse'**
  String get nextHorse;

  /// No description provided for @openDashboard.
  ///
  /// In en, this message translates to:
  /// **'OPEN DASHBOARD'**
  String get openDashboard;

  /// No description provided for @yourHorses.
  ///
  /// In en, this message translates to:
  /// **'Your horses ({count})'**
  String yourHorses(int count);

  /// No description provided for @horseOfCount.
  ///
  /// In en, this message translates to:
  /// **'Horse {index} of {count}. Show all horses'**
  String horseOfCount(int index, int count);

  /// No description provided for @tipDrag.
  ///
  /// In en, this message translates to:
  /// **'Drag to look around the stall'**
  String get tipDrag;

  /// No description provided for @tipPinch.
  ///
  /// In en, this message translates to:
  /// **'Pinch to move closer'**
  String get tipPinch;

  /// No description provided for @tipTapHorse.
  ///
  /// In en, this message translates to:
  /// **'Tap your horse to say hello'**
  String get tipTapHorse;

  /// No description provided for @tipChangeHorse.
  ///
  /// In en, this message translates to:
  /// **'Swipe the card or tap the dots to change horse'**
  String get tipChangeHorse;

  /// No description provided for @gotIt.
  ///
  /// In en, this message translates to:
  /// **'GOT IT'**
  String get gotIt;

  /// No description provided for @translatorLabel.
  ///
  /// In en, this message translates to:
  /// **'Horse translator, just for fun'**
  String get translatorLabel;

  /// No description provided for @translatorQuiet.
  ///
  /// In en, this message translates to:
  /// **'Tap your horse to hear what it might be saying.'**
  String get translatorQuiet;

  /// No description provided for @translatorHistoryTitle.
  ///
  /// In en, this message translates to:
  /// **'What {name} might be saying'**
  String translatorHistoryTitle(String name);

  /// No description provided for @translatorHistoryEmpty.
  ///
  /// In en, this message translates to:
  /// **'Nothing yet — let the greeting play out, give the horse a nudge, or push your luck and see what it has to say.'**
  String get translatorHistoryEmpty;

  /// No description provided for @translatorDisclaimer.
  ///
  /// In en, this message translates to:
  /// **'Just for fun: playful guesses, not health information.'**
  String get translatorDisclaimer;

  /// No description provided for @loadingStable.
  ///
  /// In en, this message translates to:
  /// **'LOADING THE STABLE'**
  String get loadingStable;

  /// No description provided for @stableLoadFailed.
  ///
  /// In en, this message translates to:
  /// **'The 3D stable could not be shown on this phone. Your horses are still below.'**
  String get stableLoadFailed;

  /// No description provided for @tabReports.
  ///
  /// In en, this message translates to:
  /// **'Reports'**
  String get tabReports;

  /// No description provided for @tabHome.
  ///
  /// In en, this message translates to:
  /// **'Home'**
  String get tabHome;

  /// No description provided for @tabDashboard.
  ///
  /// In en, this message translates to:
  /// **'Dashboard'**
  String get tabDashboard;

  /// No description provided for @tabReportsSemantic.
  ///
  /// In en, this message translates to:
  /// **'Reports tab'**
  String get tabReportsSemantic;

  /// No description provided for @tabHomeSemantic.
  ///
  /// In en, this message translates to:
  /// **'Home tab'**
  String get tabHomeSemantic;

  /// No description provided for @tabDashboardSemantic.
  ///
  /// In en, this message translates to:
  /// **'Dashboard tab'**
  String get tabDashboardSemantic;

  /// No description provided for @bayPlate.
  ///
  /// In en, this message translates to:
  /// **'BAY {code}'**
  String bayPlate(String code);

  /// No description provided for @noStall.
  ///
  /// In en, this message translates to:
  /// **'NO STALL'**
  String get noStall;

  /// No description provided for @postureStanding.
  ///
  /// In en, this message translates to:
  /// **'Standing'**
  String get postureStanding;

  /// No description provided for @postureRolling.
  ///
  /// In en, this message translates to:
  /// **'Rolling'**
  String get postureRolling;

  /// No description provided for @postureLyingDown.
  ///
  /// In en, this message translates to:
  /// **'Lying down'**
  String get postureLyingDown;

  /// No description provided for @timelineOut.
  ///
  /// In en, this message translates to:
  /// **'Out'**
  String get timelineOut;

  /// No description provided for @timelineIn.
  ///
  /// In en, this message translates to:
  /// **'In'**
  String get timelineIn;

  /// No description provided for @timelineDrinking.
  ///
  /// In en, this message translates to:
  /// **'Drinking'**
  String get timelineDrinking;

  /// No description provided for @timelineEating.
  ///
  /// In en, this message translates to:
  /// **'Eating'**
  String get timelineEating;

  /// No description provided for @durationHoursMinutes.
  ///
  /// In en, this message translates to:
  /// **'{hours}h {minutes}m'**
  String durationHoursMinutes(int hours, int minutes);

  /// No description provided for @durationHours.
  ///
  /// In en, this message translates to:
  /// **'{hours}h'**
  String durationHours(int hours);

  /// No description provided for @durationMinutes.
  ///
  /// In en, this message translates to:
  /// **'{minutes}m'**
  String durationMinutes(int minutes);

  /// No description provided for @durationMinutesSeconds.
  ///
  /// In en, this message translates to:
  /// **'{minutes}m {seconds}s'**
  String durationMinutesSeconds(int minutes, int seconds);

  /// No description provided for @durationSeconds.
  ///
  /// In en, this message translates to:
  /// **'{seconds}s'**
  String durationSeconds(int seconds);

  /// No description provided for @hoursValue.
  ///
  /// In en, this message translates to:
  /// **'{hours}h'**
  String hoursValue(String hours);

  /// No description provided for @unitHours.
  ///
  /// In en, this message translates to:
  /// **'h'**
  String get unitHours;

  /// No description provided for @sectionVitality.
  ///
  /// In en, this message translates to:
  /// **'Vitality'**
  String get sectionVitality;

  /// No description provided for @sectionBehaviour.
  ///
  /// In en, this message translates to:
  /// **'Behaviour Timeline'**
  String get sectionBehaviour;

  /// No description provided for @score.
  ///
  /// In en, this message translates to:
  /// **'SCORE'**
  String get score;

  /// No description provided for @vitalHydration.
  ///
  /// In en, this message translates to:
  /// **'Hydration'**
  String get vitalHydration;

  /// No description provided for @vitalNutrition.
  ///
  /// In en, this message translates to:
  /// **'Nutrition'**
  String get vitalNutrition;

  /// No description provided for @vitalActivity.
  ///
  /// In en, this message translates to:
  /// **'Activity'**
  String get vitalActivity;

  /// No description provided for @vitalCare.
  ///
  /// In en, this message translates to:
  /// **'Daily Care'**
  String get vitalCare;

  /// No description provided for @vitalWater.
  ///
  /// In en, this message translates to:
  /// **'Water'**
  String get vitalWater;

  /// No description provided for @vitalOpenDetails.
  ///
  /// In en, this message translates to:
  /// **'{vital}: {value}. Open details'**
  String vitalOpenDetails(String vital, String value);

  /// No description provided for @careDone.
  ///
  /// In en, this message translates to:
  /// **'{done}/{scheduled} Done'**
  String careDone(int done, int scheduled);

  /// No description provided for @behaviourEmpty.
  ///
  /// In en, this message translates to:
  /// **'The stall camera has not seen this horse yet today.'**
  String get behaviourEmpty;

  /// No description provided for @behaviourNow.
  ///
  /// In en, this message translates to:
  /// **'{time} · Now'**
  String behaviourNow(String time);

  /// No description provided for @liveCamera.
  ///
  /// In en, this message translates to:
  /// **'Live stall camera'**
  String get liveCamera;

  /// No description provided for @fullScreen.
  ///
  /// In en, this message translates to:
  /// **'Full screen'**
  String get fullScreen;

  /// No description provided for @badgeLive.
  ///
  /// In en, this message translates to:
  /// **'LIVE'**
  String get badgeLive;

  /// No description provided for @badgeNoCamera.
  ///
  /// In en, this message translates to:
  /// **'NO CAMERA'**
  String get badgeNoCamera;

  /// No description provided for @badgeOffline.
  ///
  /// In en, this message translates to:
  /// **'OFFLINE'**
  String get badgeOffline;

  /// No description provided for @badgeConnecting.
  ///
  /// In en, this message translates to:
  /// **'CONNECTING'**
  String get badgeConnecting;

  /// No description provided for @hydrationTitle.
  ///
  /// In en, this message translates to:
  /// **'Hydration'**
  String get hydrationTitle;

  /// No description provided for @hydrationDescription.
  ///
  /// In en, this message translates to:
  /// **'Daily drinking time and number of drinking events at the automatic waterer.'**
  String get hydrationDescription;

  /// No description provided for @drinkingTime.
  ///
  /// In en, this message translates to:
  /// **'Drinking time'**
  String get drinkingTime;

  /// No description provided for @drinksNone.
  ///
  /// In en, this message translates to:
  /// **'No drinking recorded yet today.'**
  String get drinksNone;

  /// No description provided for @frequency.
  ///
  /// In en, this message translates to:
  /// **'Frequency'**
  String get frequency;

  /// No description provided for @drinkingEvents.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 Drinking Event} other{{count} Drinking Events}}'**
  String drinkingEvents(int count);

  /// No description provided for @nutritionTitle.
  ///
  /// In en, this message translates to:
  /// **'Nutrition Intake'**
  String get nutritionTitle;

  /// No description provided for @nutritionDescription.
  ///
  /// In en, this message translates to:
  /// **'Daily eating time and number of eating events at the feeder.'**
  String get nutritionDescription;

  /// No description provided for @eatingTime.
  ///
  /// In en, this message translates to:
  /// **'Eating time'**
  String get eatingTime;

  /// No description provided for @eatingEvents.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 Eating Event} other{{count} Eating Events}}'**
  String eatingEvents(int count);

  /// No description provided for @feedsNone.
  ///
  /// In en, this message translates to:
  /// **'No eating recorded yet today.'**
  String get feedsNone;

  /// No description provided for @activityTitle.
  ///
  /// In en, this message translates to:
  /// **'Activity & Movement'**
  String get activityTitle;

  /// No description provided for @activityDescription.
  ///
  /// In en, this message translates to:
  /// **'Any movement the horse makes outside its stall (box).'**
  String get activityDescription;

  /// No description provided for @goalWhy.
  ///
  /// In en, this message translates to:
  /// **'Why this goal?'**
  String get goalWhy;

  /// No description provided for @goalWhyTitle.
  ///
  /// In en, this message translates to:
  /// **'Why {hours} hours?'**
  String goalWhyTitle(String hours);

  /// No description provided for @goalWhyBody.
  ///
  /// In en, this message translates to:
  /// **'The goal is to give horses daily freedom to move, graze and socialize, supporting their physical and mental well-being and reducing the risks of prolonged confinement. {hours} hours is a proposed stable-management target, not a scientifically established minimum.'**
  String goalWhyBody(String hours);

  /// No description provided for @goalSources.
  ///
  /// In en, this message translates to:
  /// **'Sources'**
  String get goalSources;

  /// No description provided for @sourceBhs.
  ///
  /// In en, this message translates to:
  /// **'Daily turnout and social contact.'**
  String get sourceBhs;

  /// No description provided for @sourceRspcaUk.
  ///
  /// In en, this message translates to:
  /// **'Daily exercise and access to a paddock.'**
  String get sourceRspcaUk;

  /// No description provided for @sourceRspcaAuExercise.
  ///
  /// In en, this message translates to:
  /// **'Movement supports circulation and helps prevent fluid buildup in the legs.'**
  String get sourceRspcaAuExercise;

  /// No description provided for @sourceRspcaAuStabling.
  ///
  /// In en, this message translates to:
  /// **'Prolonged confinement restricts movement, grazing and social interaction.'**
  String get sourceRspcaAuStabling;

  /// No description provided for @goalValue.
  ///
  /// In en, this message translates to:
  /// **'Goal {value}'**
  String goalValue(String value);

  /// No description provided for @goalWhyMinutesTitle.
  ///
  /// In en, this message translates to:
  /// **'Why {minutes} minutes?'**
  String goalWhyMinutesTitle(String minutes);

  /// No description provided for @drinkingGoalBody.
  ///
  /// In en, this message translates to:
  /// **'Horses drink in short bouts of under a minute, several times a day: about {minutes} minutes in all. It is a stable-management target, not a scientifically established minimum, as the waterer also affects how long a horse drinks.'**
  String drinkingGoalBody(String minutes);

  /// No description provided for @eatingGoalBody.
  ///
  /// In en, this message translates to:
  /// **'Stabled horses take 5 to 6 hours a day to eat their forage ration, so {hours} hours is the minimum. Horses with free access to hay eat for about 12 hours, so more is better.'**
  String eatingGoalBody(String hours);

  /// No description provided for @careGoalTitle.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{Why 1 visit?} other{Why {count} visits?}}'**
  String careGoalTitle(int count);

  /// No description provided for @careGoalBody.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 care visit a day} other{{count} care visits a day}}: grooming, feeding rounds and checks by the stable team. It is the plan your stable sets for your horse, and every visit the cameras see counts towards it.'**
  String careGoalBody(int count);

  /// No description provided for @sourceGiannone.
  ///
  /// In en, this message translates to:
  /// **'The latest study: an AI camera watched a stabled horse for 24 days. It drank in short bouts, mostly between 4 and 10 pm, and its drinking varied from day to day.'**
  String get sourceGiannone;

  /// No description provided for @sourceNymanDahlborn.
  ///
  /// In en, this message translates to:
  /// **'Stabled horses drank 16 to 21 times a day, 10 to 52 seconds each.'**
  String get sourceNymanDahlborn;

  /// No description provided for @sourceIowaState.
  ///
  /// In en, this message translates to:
  /// **'A horse spends 5 to 6 minutes a day drinking, over several visits to the water.'**
  String get sourceIowaState;

  /// No description provided for @sourceRagnarsson.
  ///
  /// In en, this message translates to:
  /// **'Stabled horses took 5.1 to 6.1 hours a day to eat their forage ration (81 to 96 minutes per kg of dry matter).'**
  String get sourceRagnarsson;

  /// No description provided for @sourceAuer.
  ///
  /// In en, this message translates to:
  /// **'Review of 24-hour time budgets: stabled horses on restricted rations ate for 10 to 16% of the day (2.4 to 3.8 hours); with free access to hay, up to 64%.'**
  String get sourceAuer;

  /// No description provided for @sourceFreeHay.
  ///
  /// In en, this message translates to:
  /// **'Review of the research: stabled horses with free access to hay eat about 12 hours a day (Ralston 1986).'**
  String get sourceFreeHay;

  /// No description provided for @outingTitle.
  ///
  /// In en, this message translates to:
  /// **'Out of the stall'**
  String get outingTitle;

  /// No description provided for @outingLeaving.
  ///
  /// In en, this message translates to:
  /// **'Leaving'**
  String get outingLeaving;

  /// No description provided for @outingBack.
  ///
  /// In en, this message translates to:
  /// **'Coming back'**
  String get outingBack;

  /// No description provided for @outingNoVideo.
  ///
  /// In en, this message translates to:
  /// **'No video'**
  String get outingNoVideo;

  /// No description provided for @outingStillOut.
  ///
  /// In en, this message translates to:
  /// **'Still out'**
  String get outingStillOut;

  /// No description provided for @outingsNone.
  ///
  /// In en, this message translates to:
  /// **'The horse hasn\'t left its stall yet today.'**
  String get outingsNone;

  /// No description provided for @activeTime.
  ///
  /// In en, this message translates to:
  /// **'Active time'**
  String get activeTime;

  /// No description provided for @hoursTotal.
  ///
  /// In en, this message translates to:
  /// **'{hours} Hours'**
  String hoursTotal(String hours);

  /// No description provided for @goalHours.
  ///
  /// In en, this message translates to:
  /// **'Goal {hours}h'**
  String goalHours(String hours);

  /// No description provided for @goalMet.
  ///
  /// In en, this message translates to:
  /// **'Met'**
  String get goalMet;

  /// No description provided for @goalNotYet.
  ///
  /// In en, this message translates to:
  /// **'Not yet'**
  String get goalNotYet;

  /// No description provided for @careTitle.
  ///
  /// In en, this message translates to:
  /// **'Daily Care'**
  String get careTitle;

  /// No description provided for @careDescription.
  ///
  /// In en, this message translates to:
  /// **'Each groom visit to the box, recorded from entry to exit.'**
  String get careDescription;

  /// No description provided for @careNone.
  ///
  /// In en, this message translates to:
  /// **'No groom visits recorded yet today.'**
  String get careNone;

  /// No description provided for @boxEntries.
  ///
  /// In en, this message translates to:
  /// **'Box entries'**
  String get boxEntries;

  /// No description provided for @careOf.
  ///
  /// In en, this message translates to:
  /// **'{done} of {scheduled} Done'**
  String careOf(int done, int scheduled);

  /// No description provided for @timeInBox.
  ///
  /// In en, this message translates to:
  /// **'Time in box'**
  String get timeInBox;

  /// No description provided for @openReportByDate.
  ///
  /// In en, this message translates to:
  /// **'Open a report by date'**
  String get openReportByDate;

  /// No description provided for @noReports.
  ///
  /// In en, this message translates to:
  /// **'No reports yet'**
  String get noReports;

  /// No description provided for @dayMean.
  ///
  /// In en, this message translates to:
  /// **'{days}-DAY MEAN'**
  String dayMean(int days);

  /// No description provided for @today.
  ///
  /// In en, this message translates to:
  /// **'Today'**
  String get today;

  /// No description provided for @reportRowSemantics.
  ///
  /// In en, this message translates to:
  /// **'{date}: {title}, {percent}. Open report'**
  String reportRowSemantics(String date, String title, String percent);

  /// No description provided for @pickReportHelp.
  ///
  /// In en, this message translates to:
  /// **'Open a report'**
  String get pickReportHelp;

  /// No description provided for @pickReportConfirm.
  ///
  /// In en, this message translates to:
  /// **'Open'**
  String get pickReportConfirm;

  /// No description provided for @backToReports.
  ///
  /// In en, this message translates to:
  /// **'Back to the reports'**
  String get backToReports;

  /// No description provided for @vitality.
  ///
  /// In en, this message translates to:
  /// **'VITALITY'**
  String get vitality;

  /// No description provided for @reportSentence.
  ///
  /// In en, this message translates to:
  /// **'\"{name} was {mood} {when}.\"'**
  String reportSentence(String name, String mood, String when);

  /// No description provided for @whenToday.
  ///
  /// In en, this message translates to:
  /// **'today'**
  String get whenToday;

  /// No description provided for @whenYesterday.
  ///
  /// In en, this message translates to:
  /// **'yesterday'**
  String get whenYesterday;

  /// No description provided for @whenOn.
  ///
  /// In en, this message translates to:
  /// **'on {day}'**
  String whenOn(String day);

  /// No description provided for @pillarHydration.
  ///
  /// In en, this message translates to:
  /// **'Hydration'**
  String get pillarHydration;

  /// No description provided for @pillarNutrition.
  ///
  /// In en, this message translates to:
  /// **'Nutrition'**
  String get pillarNutrition;

  /// No description provided for @pillarMovement.
  ///
  /// In en, this message translates to:
  /// **'Movement'**
  String get pillarMovement;

  /// No description provided for @pillarCare.
  ///
  /// In en, this message translates to:
  /// **'Care'**
  String get pillarCare;

  /// No description provided for @movementActive.
  ///
  /// In en, this message translates to:
  /// **'Active'**
  String get movementActive;

  /// No description provided for @movementSteady.
  ///
  /// In en, this message translates to:
  /// **'Steady'**
  String get movementSteady;

  /// No description provided for @movementRested.
  ///
  /// In en, this message translates to:
  /// **'Rested'**
  String get movementRested;

  /// No description provided for @careVisits.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{Visit} other{Visits}}'**
  String careVisits(int count);

  /// No description provided for @drinksCount.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 drink} other{{count} drinks}}'**
  String drinksCount(int count);

  /// No description provided for @mealsCount.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 time} other{{count} times}}'**
  String mealsCount(int count);

  /// No description provided for @reportVideos.
  ///
  /// In en, this message translates to:
  /// **'VIDEOS'**
  String get reportVideos;

  /// No description provided for @videosCount.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 VIDEO} other{{count} VIDEOS}}'**
  String videosCount(int count);

  /// No description provided for @videosNone.
  ///
  /// In en, this message translates to:
  /// **'No videos kept for this day.'**
  String get videosNone;

  /// No description provided for @videoCare.
  ///
  /// In en, this message translates to:
  /// **'Groom visit'**
  String get videoCare;

  /// No description provided for @videoGroupOutings.
  ///
  /// In en, this message translates to:
  /// **'Out of the stall'**
  String get videoGroupOutings;

  /// No description provided for @videoOut.
  ///
  /// In en, this message translates to:
  /// **'Left the stall'**
  String get videoOut;

  /// No description provided for @videoIn.
  ///
  /// In en, this message translates to:
  /// **'Back in the stall'**
  String get videoIn;

  /// No description provided for @copyLink.
  ///
  /// In en, this message translates to:
  /// **'Copy link'**
  String get copyLink;

  /// No description provided for @linkCopied.
  ///
  /// In en, this message translates to:
  /// **'Link copied'**
  String get linkCopied;

  /// No description provided for @watchVideo.
  ///
  /// In en, this message translates to:
  /// **'Watch video'**
  String get watchVideo;

  /// No description provided for @narrativeRestlessTitle.
  ///
  /// In en, this message translates to:
  /// **'Restless & Rolling'**
  String get narrativeRestlessTitle;

  /// No description provided for @narrativeRestlessMood.
  ///
  /// In en, this message translates to:
  /// **'restless, with more rolling than usual'**
  String get narrativeRestlessMood;

  /// No description provided for @narrativeLightOnWaterTitle.
  ///
  /// In en, this message translates to:
  /// **'Light on Water'**
  String get narrativeLightOnWaterTitle;

  /// No description provided for @narrativeLightOnWaterMood.
  ///
  /// In en, this message translates to:
  /// **'a little light on water'**
  String get narrativeLightOnWaterMood;

  /// No description provided for @narrativeOffFeedTitle.
  ///
  /// In en, this message translates to:
  /// **'Off the Feed'**
  String get narrativeOffFeedTitle;

  /// No description provided for @narrativeOffFeedMood.
  ///
  /// In en, this message translates to:
  /// **'picky at the manger'**
  String get narrativeOffFeedMood;

  /// No description provided for @narrativeNoCareTitle.
  ///
  /// In en, this message translates to:
  /// **'No Groom Visit'**
  String get narrativeNoCareTitle;

  /// No description provided for @narrativeNoCareMood.
  ///
  /// In en, this message translates to:
  /// **'without a groom visit'**
  String get narrativeNoCareMood;

  /// No description provided for @narrativeLongOutingTitle.
  ///
  /// In en, this message translates to:
  /// **'Long Day Outside'**
  String get narrativeLongOutingTitle;

  /// No description provided for @narrativeLongOutingMood.
  ///
  /// In en, this message translates to:
  /// **'out of the stall for much of the day'**
  String get narrativeLongOutingMood;

  /// No description provided for @narrativeHighEnergyTitle.
  ///
  /// In en, this message translates to:
  /// **'Active Day'**
  String get narrativeHighEnergyTitle;

  /// No description provided for @narrativeHighEnergyMood.
  ///
  /// In en, this message translates to:
  /// **'active and on the move'**
  String get narrativeHighEnergyMood;

  /// No description provided for @narrativeDeepRestTitle.
  ///
  /// In en, this message translates to:
  /// **'Deep Rest & Cadence'**
  String get narrativeDeepRestTitle;

  /// No description provided for @narrativeDeepRestMood.
  ///
  /// In en, this message translates to:
  /// **'deeply rested and quiet in the box'**
  String get narrativeDeepRestMood;

  /// No description provided for @narrativeVibrantTitle.
  ///
  /// In en, this message translates to:
  /// **'Vibrant & Calm'**
  String get narrativeVibrantTitle;

  /// No description provided for @narrativeVibrantMood.
  ///
  /// In en, this message translates to:
  /// **'vibrant, calm, and in peak form'**
  String get narrativeVibrantMood;

  /// No description provided for @narrativeSettledTitle.
  ///
  /// In en, this message translates to:
  /// **'Settled & Steady'**
  String get narrativeSettledTitle;

  /// No description provided for @narrativeSettledMood.
  ///
  /// In en, this message translates to:
  /// **'settled, steady and content'**
  String get narrativeSettledMood;

  /// No description provided for @narrativeQuietTitle.
  ///
  /// In en, this message translates to:
  /// **'A Quieter Day'**
  String get narrativeQuietTitle;

  /// No description provided for @narrativeQuietMood.
  ///
  /// In en, this message translates to:
  /// **'quieter than usual'**
  String get narrativeQuietMood;

  /// No description provided for @narrativeUnseenTitle.
  ///
  /// In en, this message translates to:
  /// **'Out of Sight'**
  String get narrativeUnseenTitle;

  /// No description provided for @narrativeUnseenMood.
  ///
  /// In en, this message translates to:
  /// **'out of the stall camera\'s sight'**
  String get narrativeUnseenMood;

  /// No description provided for @drawerAcademy.
  ///
  /// In en, this message translates to:
  /// **'Academy'**
  String get drawerAcademy;

  /// No description provided for @academyTitle.
  ///
  /// In en, this message translates to:
  /// **'HCS Academy'**
  String get academyTitle;

  /// No description provided for @tourStepOf.
  ///
  /// In en, this message translates to:
  /// **'STEP {index} OF {count}'**
  String tourStepOf(int index, int count);

  /// No description provided for @tourStart.
  ///
  /// In en, this message translates to:
  /// **'LET\'S GO'**
  String get tourStart;

  /// No description provided for @tourNext.
  ///
  /// In en, this message translates to:
  /// **'NEXT'**
  String get tourNext;

  /// No description provided for @tourBack.
  ///
  /// In en, this message translates to:
  /// **'Back'**
  String get tourBack;

  /// No description provided for @tourFinish.
  ///
  /// In en, this message translates to:
  /// **'FINISH'**
  String get tourFinish;

  /// No description provided for @tourShowMe.
  ///
  /// In en, this message translates to:
  /// **'SHOW ME'**
  String get tourShowMe;

  /// No description provided for @tourEnd.
  ///
  /// In en, this message translates to:
  /// **'End the tour'**
  String get tourEnd;

  /// No description provided for @tourSkip.
  ///
  /// In en, this message translates to:
  /// **'Skip'**
  String get tourSkip;

  /// No description provided for @tourDoIt.
  ///
  /// In en, this message translates to:
  /// **'Tap the highlighted button'**
  String get tourDoIt;

  /// No description provided for @tourWelcomeTitle.
  ///
  /// In en, this message translates to:
  /// **'Welcome, {name}'**
  String tourWelcomeTitle(String name);

  /// No description provided for @tourWelcomeBody.
  ///
  /// In en, this message translates to:
  /// **'A one-minute walk through your stable. End it any time.'**
  String get tourWelcomeBody;

  /// No description provided for @tourStageTitle.
  ///
  /// In en, this message translates to:
  /// **'Your stable yard'**
  String get tourStageTitle;

  /// No description provided for @tourStageBody.
  ///
  /// In en, this message translates to:
  /// **'Your horse, live in 3D. Drag to look around, pinch to zoom. Try it:'**
  String get tourStageBody;

  /// No description provided for @tourTapOnce.
  ///
  /// In en, this message translates to:
  /// **'Tap once'**
  String get tourTapOnce;

  /// No description provided for @tourTapOnceResult.
  ///
  /// In en, this message translates to:
  /// **'It tosses its head'**
  String get tourTapOnceResult;

  /// No description provided for @tourTapTwice.
  ///
  /// In en, this message translates to:
  /// **'Tap twice, quickly'**
  String get tourTapTwice;

  /// No description provided for @tourTapTwiceResult.
  ///
  /// In en, this message translates to:
  /// **'It rears up'**
  String get tourTapTwiceResult;

  /// No description provided for @tourPracticeDone.
  ///
  /// In en, this message translates to:
  /// **'Well done! That\'s how it answers you.'**
  String get tourPracticeDone;

  /// No description provided for @tourPracticeLocked.
  ///
  /// In en, this message translates to:
  /// **'Try both to carry on'**
  String get tourPracticeLocked;

  /// No description provided for @tourCardTitle.
  ///
  /// In en, this message translates to:
  /// **'Horse card'**
  String get tourCardTitle;

  /// No description provided for @tourCardBody.
  ///
  /// In en, this message translates to:
  /// **'Name and bay. Swipe to switch horses.'**
  String get tourCardBody;

  /// No description provided for @tourTranslatorTitle.
  ///
  /// In en, this message translates to:
  /// **'Horse translator'**
  String get tourTranslatorTitle;

  /// No description provided for @tourTranslatorBody.
  ///
  /// In en, this message translates to:
  /// **'A playful guess at each neigh, not health advice. Tap to see them all.'**
  String get tourTranslatorBody;

  /// No description provided for @tourSoundTitle.
  ///
  /// In en, this message translates to:
  /// **'Stable sounds'**
  String get tourSoundTitle;

  /// No description provided for @tourSoundBody.
  ///
  /// In en, this message translates to:
  /// **'Sound on or off. Your choice is saved.'**
  String get tourSoundBody;

  /// No description provided for @tourEnterTitle.
  ///
  /// In en, this message translates to:
  /// **'Open the dashboard'**
  String get tourEnterTitle;

  /// No description provided for @tourEnterBody.
  ///
  /// In en, this message translates to:
  /// **'Tap OPEN DASHBOARD to see your horse\'s day.'**
  String get tourEnterBody;

  /// No description provided for @tourCameraTitle.
  ///
  /// In en, this message translates to:
  /// **'Live camera'**
  String get tourCameraTitle;

  /// No description provided for @tourCameraBody.
  ///
  /// In en, this message translates to:
  /// **'Your horse, right now. Tap full screen to look closer.'**
  String get tourCameraBody;

  /// No description provided for @tourWellnessTitle.
  ///
  /// In en, this message translates to:
  /// **'Today\'s score'**
  String get tourWellnessTitle;

  /// No description provided for @tourWellnessBody.
  ///
  /// In en, this message translates to:
  /// **'Water, feed, movement and care in one number.'**
  String get tourWellnessBody;

  /// No description provided for @tourVitalsTitle.
  ///
  /// In en, this message translates to:
  /// **'The four vitals'**
  String get tourVitalsTitle;

  /// No description provided for @tourVitalsBody.
  ///
  /// In en, this message translates to:
  /// **'Tap one to see every event, its video and its goal.'**
  String get tourVitalsBody;

  /// No description provided for @tourBehaviourTitle.
  ///
  /// In en, this message translates to:
  /// **'Behaviour timeline'**
  String get tourBehaviourTitle;

  /// No description provided for @tourBehaviourBody.
  ///
  /// In en, this message translates to:
  /// **'The day since midnight; the lit circle is now. Rolling more than usual? Tell HCS.'**
  String get tourBehaviourBody;

  /// No description provided for @tourReportsTabTitle.
  ///
  /// In en, this message translates to:
  /// **'Daily reports'**
  String get tourReportsTabTitle;

  /// No description provided for @tourReportsTabBody.
  ///
  /// In en, this message translates to:
  /// **'Tap the reports icon to look back.'**
  String get tourReportsTabBody;

  /// No description provided for @tourMeanTitle.
  ///
  /// In en, this message translates to:
  /// **'7-day view'**
  String get tourMeanTitle;

  /// No description provided for @tourMeanBody.
  ///
  /// In en, this message translates to:
  /// **'The week\'s average. Read any day well below it.'**
  String get tourMeanBody;

  /// No description provided for @tourCalendarTitle.
  ///
  /// In en, this message translates to:
  /// **'Any date'**
  String get tourCalendarTitle;

  /// No description provided for @tourCalendarBody.
  ///
  /// In en, this message translates to:
  /// **'Pick a day to open its report.'**
  String get tourCalendarBody;

  /// No description provided for @tourFeedTitle.
  ///
  /// In en, this message translates to:
  /// **'Open a report'**
  String get tourFeedTitle;

  /// No description provided for @tourFeedBody.
  ///
  /// In en, this message translates to:
  /// **'Tap the newest one.'**
  String get tourFeedBody;

  /// No description provided for @tourHomeTabTitle.
  ///
  /// In en, this message translates to:
  /// **'Back to the stable'**
  String get tourHomeTabTitle;

  /// No description provided for @tourHomeTabBody.
  ///
  /// In en, this message translates to:
  /// **'Tap the home icon. This bar gets you anywhere.'**
  String get tourHomeTabBody;

  /// No description provided for @tourMenuTitle.
  ///
  /// In en, this message translates to:
  /// **'The menu'**
  String get tourMenuTitle;

  /// No description provided for @tourMenuBody.
  ///
  /// In en, this message translates to:
  /// **'Your account and settings. Tap to open.'**
  String get tourMenuBody;

  /// No description provided for @tourFinishTitle.
  ///
  /// In en, this message translates to:
  /// **'You\'re all set'**
  String get tourFinishTitle;

  /// No description provided for @tourFinishBody.
  ///
  /// In en, this message translates to:
  /// **'Enjoy your horses.'**
  String get tourFinishBody;

  /// No description provided for @tourLanguageTitle.
  ///
  /// In en, this message translates to:
  /// **'Choose your language'**
  String get tourLanguageTitle;

  /// No description provided for @tourLanguageBody.
  ///
  /// In en, this message translates to:
  /// **'For the tour and the app. Change it any time in the menu.'**
  String get tourLanguageBody;

  /// No description provided for @tourReportDayTitle.
  ///
  /// In en, this message translates to:
  /// **'A report a day'**
  String get tourReportDayTitle;

  /// No description provided for @tourReportDayBody.
  ///
  /// In en, this message translates to:
  /// **'Ready at midnight. You\'ll get a notification.'**
  String get tourReportDayBody;

  /// No description provided for @tourReportVitalityTitle.
  ///
  /// In en, this message translates to:
  /// **'The day\'s score'**
  String get tourReportVitalityTitle;

  /// No description provided for @tourReportVitalityBody.
  ///
  /// In en, this message translates to:
  /// **'One ring and a line on how your horse was.'**
  String get tourReportVitalityBody;

  /// No description provided for @tourReportPillarsTitle.
  ///
  /// In en, this message translates to:
  /// **'The four pillars'**
  String get tourReportPillarsTitle;

  /// No description provided for @tourReportPillarsBody.
  ///
  /// In en, this message translates to:
  /// **'Water, feed, movement and care, each against its goal.'**
  String get tourReportPillarsBody;

  /// No description provided for @tourReportMomentsTitle.
  ///
  /// In en, this message translates to:
  /// **'Videos'**
  String get tourReportMomentsTitle;

  /// No description provided for @tourReportMomentsBody.
  ///
  /// In en, this message translates to:
  /// **'Every drink, meal, visit and outing. Tap to watch; each has a link to share.'**
  String get tourReportMomentsBody;

  /// No description provided for @tourReportBackTitle.
  ///
  /// In en, this message translates to:
  /// **'Back to reports'**
  String get tourReportBackTitle;

  /// No description provided for @tourReportBackBody.
  ///
  /// In en, this message translates to:
  /// **'Tap back.'**
  String get tourReportBackBody;

  /// No description provided for @tourDrawerProfileBody.
  ///
  /// In en, this message translates to:
  /// **'Your name, email and membership.'**
  String get tourDrawerProfileBody;

  /// No description provided for @tourDrawerAcademyBody.
  ///
  /// In en, this message translates to:
  /// **'Replay this tour any time.'**
  String get tourDrawerAcademyBody;

  /// No description provided for @tourDrawerLanguageBody.
  ///
  /// In en, this message translates to:
  /// **'Change the app\'s language.'**
  String get tourDrawerLanguageBody;

  /// No description provided for @tourDrawerAppearanceBody.
  ///
  /// In en, this message translates to:
  /// **'Dark, light, or match your phone.'**
  String get tourDrawerAppearanceBody;

  /// No description provided for @tourDrawerPrivacyBody.
  ///
  /// In en, this message translates to:
  /// **'How HCS protects your data.'**
  String get tourDrawerPrivacyBody;

  /// No description provided for @tourDrawerLogOutBody.
  ///
  /// In en, this message translates to:
  /// **'Sign out on this phone.'**
  String get tourDrawerLogOutBody;

  /// No description provided for @reportShare.
  ///
  /// In en, this message translates to:
  /// **'Share or download'**
  String get reportShare;

  /// No description provided for @reportSharePdf.
  ///
  /// In en, this message translates to:
  /// **'Share as PDF'**
  String get reportSharePdf;

  /// No description provided for @reportSharePdfDetail.
  ///
  /// In en, this message translates to:
  /// **'Send it by WhatsApp, email or any other app'**
  String get reportSharePdfDetail;

  /// No description provided for @reportSavePdf.
  ///
  /// In en, this message translates to:
  /// **'Download or print'**
  String get reportSavePdf;

  /// No description provided for @reportSavePdfDetail.
  ///
  /// In en, this message translates to:
  /// **'Save the PDF to your phone, or print it'**
  String get reportSavePdfDetail;

  /// No description provided for @reportPdfFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not prepare the report\'s PDF. Try again.'**
  String get reportPdfFailed;

  /// No description provided for @reportPdfTitle.
  ///
  /// In en, this message translates to:
  /// **'Daily report'**
  String get reportPdfTitle;

  /// No description provided for @reportPdfPrepared.
  ///
  /// In en, this message translates to:
  /// **'Prepared by HCS on {when}'**
  String reportPdfPrepared(String when);

  /// No description provided for @tourReportShareTitle.
  ///
  /// In en, this message translates to:
  /// **'Share or download'**
  String get tourReportShareTitle;

  /// No description provided for @tourReportShareBody.
  ///
  /// In en, this message translates to:
  /// **'Send it as a PDF to your vet or trainer, or print it.'**
  String get tourReportShareBody;

  /// Stall camera recording of a visit.
  ///
  /// In en, this message translates to:
  /// **'Play'**
  String get playRecording;

  /// Stall camera recording of a visit.
  ///
  /// In en, this message translates to:
  /// **'Pause'**
  String get pauseRecording;

  /// No description provided for @drawerSupport.
  ///
  /// In en, this message translates to:
  /// **'Support'**
  String get drawerSupport;

  /// No description provided for @tourDrawerSupportBody.
  ///
  /// In en, this message translates to:
  /// **'Chat with the HCS team, right here.'**
  String get tourDrawerSupportBody;

  /// No description provided for @supportTitle.
  ///
  /// In en, this message translates to:
  /// **'HCS Support'**
  String get supportTitle;

  /// No description provided for @supportTyping.
  ///
  /// In en, this message translates to:
  /// **'typing…'**
  String get supportTyping;

  /// No description provided for @supportTypingLabel.
  ///
  /// In en, this message translates to:
  /// **'HCS Support is typing'**
  String get supportTypingLabel;

  /// No description provided for @supportEmpty.
  ///
  /// In en, this message translates to:
  /// **'How can we help? Write to HCS support about your horses, your membership or the app, and the team will answer here.'**
  String get supportEmpty;

  /// No description provided for @supportHint.
  ///
  /// In en, this message translates to:
  /// **'Message'**
  String get supportHint;

  /// No description provided for @supportSend.
  ///
  /// In en, this message translates to:
  /// **'Send'**
  String get supportSend;

  /// No description provided for @supportSendFailed.
  ///
  /// In en, this message translates to:
  /// **'Your message could not be sent. Try again.'**
  String get supportSendFailed;

  /// No description provided for @supportYou.
  ///
  /// In en, this message translates to:
  /// **'You'**
  String get supportYou;

  /// No description provided for @supportYesterday.
  ///
  /// In en, this message translates to:
  /// **'Yesterday'**
  String get supportYesterday;

  /// No description provided for @supportReply.
  ///
  /// In en, this message translates to:
  /// **'Reply'**
  String get supportReply;

  /// No description provided for @supportCopy.
  ///
  /// In en, this message translates to:
  /// **'Copy'**
  String get supportCopy;

  /// No description provided for @supportCopied.
  ///
  /// In en, this message translates to:
  /// **'Message copied'**
  String get supportCopied;

  /// No description provided for @supportCancelReply.
  ///
  /// In en, this message translates to:
  /// **'Cancel reply'**
  String get supportCancelReply;

  /// No description provided for @supportRetry.
  ///
  /// In en, this message translates to:
  /// **'Try again'**
  String get supportRetry;

  /// No description provided for @supportDelete.
  ///
  /// In en, this message translates to:
  /// **'Delete'**
  String get supportDelete;

  /// No description provided for @supportReactFailed.
  ///
  /// In en, this message translates to:
  /// **'Your reaction could not be saved. Try again.'**
  String get supportReactFailed;

  /// No description provided for @supportStatusSending.
  ///
  /// In en, this message translates to:
  /// **'Sending'**
  String get supportStatusSending;

  /// No description provided for @supportStatusSent.
  ///
  /// In en, this message translates to:
  /// **'Sent'**
  String get supportStatusSent;

  /// No description provided for @supportStatusDelivered.
  ///
  /// In en, this message translates to:
  /// **'Delivered'**
  String get supportStatusDelivered;

  /// No description provided for @supportStatusSeen.
  ///
  /// In en, this message translates to:
  /// **'Seen'**
  String get supportStatusSeen;

  /// No description provided for @supportStatusFailed.
  ///
  /// In en, this message translates to:
  /// **'Not sent. Tap to try again.'**
  String get supportStatusFailed;

  /// No description provided for @supportAttach.
  ///
  /// In en, this message translates to:
  /// **'Send a photo or video'**
  String get supportAttach;

  /// No description provided for @supportFromLibrary.
  ///
  /// In en, this message translates to:
  /// **'Photo or video from your library'**
  String get supportFromLibrary;

  /// No description provided for @supportTakePhoto.
  ///
  /// In en, this message translates to:
  /// **'Take a photo'**
  String get supportTakePhoto;

  /// No description provided for @supportPhoto.
  ///
  /// In en, this message translates to:
  /// **'Photo'**
  String get supportPhoto;

  /// No description provided for @supportVideo.
  ///
  /// In en, this message translates to:
  /// **'Video'**
  String get supportVideo;

  /// No description provided for @supportCaptionHint.
  ///
  /// In en, this message translates to:
  /// **'Add a message (optional)'**
  String get supportCaptionHint;

  /// No description provided for @supportFileTooBig.
  ///
  /// In en, this message translates to:
  /// **'This is {size}. Photos and videos can be up to 5 MB.'**
  String supportFileTooBig(String size);

  /// No description provided for @supportFileNotMedia.
  ///
  /// In en, this message translates to:
  /// **'Only photos and videos can be sent.'**
  String get supportFileNotMedia;

  /// No description provided for @supportFileUnreadable.
  ///
  /// In en, this message translates to:
  /// **'That file could not be opened. Try another.'**
  String get supportFileUnreadable;

  /// No description provided for @supportPhotoFailed.
  ///
  /// In en, this message translates to:
  /// **'This photo could not be loaded.'**
  String get supportPhotoFailed;

  /// No description provided for @supportPlayVideo.
  ///
  /// In en, this message translates to:
  /// **'Play the video'**
  String get supportPlayVideo;

  /// No description provided for @supportReactWith.
  ///
  /// In en, this message translates to:
  /// **'React with {emoji}'**
  String supportReactWith(String emoji);

  /// No description provided for @supportChannel.
  ///
  /// In en, this message translates to:
  /// **'Messages from HCS Support'**
  String get supportChannel;

  /// The name the phone's settings give HCS's notifications about the member's horse: a vital at 100%, the daily report ready.
  ///
  /// In en, this message translates to:
  /// **'Your horse\'s day'**
  String get horseAlertsChannel;

  /// No description provided for @supportUnread.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 unread message from HCS Support} other{{count} unread messages from HCS Support}}'**
  String supportUnread(int count);

  /// No description provided for @profileDeleteAccount.
  ///
  /// In en, this message translates to:
  /// **'Delete account'**
  String get profileDeleteAccount;

  /// No description provided for @deleteAccountTitle.
  ///
  /// In en, this message translates to:
  /// **'Delete your account?'**
  String get deleteAccountTitle;

  /// Asked before a member deletes their own account from the profile, which the stores require the app to offer.
  ///
  /// In en, this message translates to:
  /// **'Your account is deleted and you can no longer sign in, and this phone stops getting notifications. Your horses stay in HCS\'s care. HCS keeps your account for 10 days in case you ask to get it back; after that it is deleted permanently. Enter your password to confirm.'**
  String get deleteAccountMessage;

  /// No description provided for @deleteAccountPassword.
  ///
  /// In en, this message translates to:
  /// **'Password'**
  String get deleteAccountPassword;

  /// No description provided for @deleteAccountConfirm.
  ///
  /// In en, this message translates to:
  /// **'Delete'**
  String get deleteAccountConfirm;

  /// No description provided for @deleteAccountKeep.
  ///
  /// In en, this message translates to:
  /// **'Keep account'**
  String get deleteAccountKeep;

  /// No description provided for @deleteAccountWrongPassword.
  ///
  /// In en, this message translates to:
  /// **'That is not your password.'**
  String get deleteAccountWrongPassword;

  /// A wrong password when deleting the account: how many more tries before deleting is held back for an hour.
  ///
  /// In en, this message translates to:
  /// **'That is not your password. {count, plural, =1{1 try left} other{{count} tries left}}, then deleting waits an hour.'**
  String deleteAccountTriesLeft(int count);

  /// After three wrong passwords, deleting the account waits an hour; time counts down as minutes:seconds.
  ///
  /// In en, this message translates to:
  /// **'Too many wrong passwords. You can try again in {time}.'**
  String deleteAccountLocked(String time);

  /// An admin signed in to the app taps Delete account: HCS only lets admins be deleted from the admin website.
  ///
  /// In en, this message translates to:
  /// **'This is an admin account. Admin accounts are deleted from the admin website, not from the app.'**
  String get deleteAccountAdmin;

  /// No description provided for @deleteAccountFailed.
  ///
  /// In en, this message translates to:
  /// **'Your account could not be deleted. Check your connection and try again.'**
  String get deleteAccountFailed;

  /// No description provided for @accountDeleted.
  ///
  /// In en, this message translates to:
  /// **'Your account has been deleted. Contact HCS within 10 days to get it back; after that it is deleted permanently.'**
  String get accountDeleted;
}

class _AppLocalizationsDelegate
    extends LocalizationsDelegate<AppLocalizations> {
  const _AppLocalizationsDelegate();

  @override
  Future<AppLocalizations> load(Locale locale) {
    return SynchronousFuture<AppLocalizations>(lookupAppLocalizations(locale));
  }

  @override
  bool isSupported(Locale locale) =>
      <String>['ar', 'en', 'he'].contains(locale.languageCode);

  @override
  bool shouldReload(_AppLocalizationsDelegate old) => false;
}

AppLocalizations lookupAppLocalizations(Locale locale) {
  // Lookup logic when only language code is specified.
  switch (locale.languageCode) {
    case 'ar':
      return AppLocalizationsAr();
    case 'en':
      return AppLocalizationsEn();
    case 'he':
      return AppLocalizationsHe();
  }

  throw FlutterError(
    'AppLocalizations.delegate failed to load unsupported locale "$locale". This is likely '
    'an issue with the localizations generation tool. Please file an issue '
    'on GitHub with a reproducible sample app and the gen-l10n configuration '
    'that was used.',
  );
}
