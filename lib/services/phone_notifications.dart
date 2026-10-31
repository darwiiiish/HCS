import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';

/// The notifications the app shows itself while it runs: support's answers
/// ([PhoneSupportAlerts]), and HCS's word about a horse that arrives while
/// the app is in front ([FirebasePhonePush]); with the app in the background
/// or closed, the phone shows those by itself. The phone has one such
/// plugin, set up once, so both go through here, and each tap goes to
/// whichever kind was tapped by its payload.
class PhoneNotifications {
  PhoneNotifications._();

  static final instance = PhoneNotifications._();

  final plugin = FlutterLocalNotificationsPlugin();
  final _taps = StreamController<String?>.broadcast();
  Future<bool>? _ready;

  /// Notifications on Android and iPhone; anywhere else (the desktop
  /// preview, the web) there are none.
  static bool get supported =>
      !kIsWeb &&
      (defaultTargetPlatform == TargetPlatform.android ||
          defaultTargetPlatform == TargetPlatform.iOS);

  /// The payload of each notification the member taps: null for support's.
  Stream<String?> get taps => _taps.stream;

  /// Sets the plugin up, once; false where there are no notifications.
  Future<bool> ready() => _ready ??= () async {
    if (!supported) return false;
    try {
      await plugin.initialize(
        settings: const InitializationSettings(
          android: AndroidInitializationSettings('ic_notification'),
          iOS: DarwinInitializationSettings(
            // Asked for after sign-in, not at launch.
            requestAlertPermission: false,
            requestBadgePermission: false,
            requestSoundPermission: false,
          ),
        ),
        onDidReceiveNotificationResponse: (response) =>
            _taps.add(response.payload),
      );
      return true;
    } catch (error) {
      debugPrint('Notifications could not be set up: $error');
      return false;
    }
  }();

  /// The notification the app was opened with, if it was closed and the
  /// member opened it by tapping one of these: its payload, null for
  /// support's. Null altogether when it was opened some other way.
  Future<({String? payload})?> tappedAtLaunch() async {
    if (!await ready()) return null;
    try {
      final launch = await plugin.getNotificationAppLaunchDetails();
      final response = launch?.notificationResponse;
      if (launch == null || !launch.didNotificationLaunchApp) return null;
      return (payload: response?.payload);
    } catch (error) {
      debugPrint('Notification the app opened with not read: $error');
      return null;
    }
  }

  /// Asks the phone, once, whether the app may show notifications.
  Future<void> askPermission() async {
    if (!await ready()) return;
    try {
      await plugin
          .resolvePlatformSpecificImplementation<
            AndroidFlutterLocalNotificationsPlugin
          >()
          ?.requestNotificationsPermission();
      await plugin
          .resolvePlatformSpecificImplementation<
            IOSFlutterLocalNotificationsPlugin
          >()
          ?.requestPermissions(alert: true, badge: true, sound: true);
    } catch (error) {
      debugPrint('Notification permission not asked: $error');
    }
  }
}
