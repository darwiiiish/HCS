import 'package:flutter/foundation.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';

/// The phone's notification for a new answer from HCS support. Shown by the
/// app itself while it runs (in front or in the background), when the API
/// says over its socket that support has written: nothing reaches a phone
/// whose app is fully closed.
abstract interface class SupportAlerts {
  /// Called when the member taps the notification.
  set onTap(VoidCallback? callback);

  /// Asks the phone, once, whether the app may show notifications.
  Future<void> askPermission();

  /// Shows support's newest answer, [title] over [body], in place of any
  /// before it; [count] is how many are unread altogether.
  Future<void> show({
    required String title,
    required String body,
    required int count,
    required String channelName,
  });

  /// Takes the notification away: the member has read the chat.
  Future<void> clear();
}

/// Notifications on Android and iPhone; anywhere else (the desktop preview,
/// the web) there are none and these do nothing.
class PhoneSupportAlerts implements SupportAlerts {
  final _plugin = FlutterLocalNotificationsPlugin();
  Future<bool>? _ready;
  VoidCallback? _onTap;

  /// The one notification support's answers share, replaced each time.
  static const _id = 1;
  static const _channel = 'support';

  static bool get _supported =>
      !kIsWeb &&
      (defaultTargetPlatform == TargetPlatform.android ||
          defaultTargetPlatform == TargetPlatform.iOS);

  @override
  set onTap(VoidCallback? callback) => _onTap = callback;

  Future<bool> _setUp() => _ready ??= () async {
    if (!_supported) return false;
    try {
      await _plugin.initialize(
        settings: const InitializationSettings(
          android: AndroidInitializationSettings('ic_notification'),
          iOS: DarwinInitializationSettings(
            // Asked for in askPermission, after sign-in, not at launch.
            requestAlertPermission: false,
            requestBadgePermission: false,
            requestSoundPermission: false,
          ),
        ),
        onDidReceiveNotificationResponse: (_) => _onTap?.call(),
      );
      return true;
    } catch (error) {
      debugPrint('Notifications could not be set up: $error');
      return false;
    }
  }();

  @override
  Future<void> askPermission() async {
    if (!await _setUp()) return;
    try {
      await _plugin
          .resolvePlatformSpecificImplementation<
            AndroidFlutterLocalNotificationsPlugin
          >()
          ?.requestNotificationsPermission();
      await _plugin
          .resolvePlatformSpecificImplementation<
            IOSFlutterLocalNotificationsPlugin
          >()
          ?.requestPermissions(alert: true, badge: true, sound: true);
    } catch (error) {
      debugPrint('Notification permission not asked: $error');
    }
  }

  @override
  Future<void> show({
    required String title,
    required String body,
    required int count,
    required String channelName,
  }) async {
    if (!await _setUp()) return;
    try {
      await _plugin.show(
        id: _id,
        title: title,
        body: body,
        notificationDetails: NotificationDetails(
          android: AndroidNotificationDetails(
            _channel,
            channelName,
            importance: Importance.high,
            priority: Priority.high,
            category: AndroidNotificationCategory.message,
            number: count,
          ),
          iOS: DarwinNotificationDetails(badgeNumber: count),
        ),
      );
    } catch (error) {
      debugPrint('Notification not shown: $error');
    }
  }

  @override
  Future<void> clear() async {
    if (!await _setUp()) return;
    try {
      await _plugin.cancel(id: _id);
    } catch (_) {
      // Nothing to take away.
    }
  }
}
