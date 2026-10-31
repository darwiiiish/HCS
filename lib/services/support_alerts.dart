import 'package:flutter/foundation.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';

import 'phone_notifications.dart';

/// The phone's notification for a new answer from HCS support. Shown by the
/// app itself while it runs (in front or in the background), when the API
/// says over its socket that support has written: nothing reaches a phone
/// whose app is fully closed.
abstract interface class SupportAlerts {
  /// Called when the member taps the notification.
  set onTap(VoidCallback? callback);

  /// Whether the app, closed, was opened by tapping the notification.
  Future<bool> tappedAtLaunch();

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
  PhoneSupportAlerts() {
    // Support's notifications are the ones without a payload.
    _phone.taps
        .where((payload) => payload == null)
        .listen((_) => _onTap?.call());
  }

  final _phone = PhoneNotifications.instance;
  VoidCallback? _onTap;

  /// The one notification support's answers share, replaced each time.
  static const _id = 1;

  /// The one HCS sends itself (the API's SUPPORT_TAG): Android files it as
  /// number 0 under that tag, an iPhone under that collapse id.
  static const _sentId = 0;
  static const _sentTag = '0';
  static const _channel = 'support';

  FlutterLocalNotificationsPlugin get _plugin => _phone.plugin;

  @override
  set onTap(VoidCallback? callback) => _onTap = callback;

  @override
  Future<bool> tappedAtLaunch() async {
    final launch = await _phone.tappedAtLaunch();
    return launch != null && launch.payload == null;
  }

  @override
  Future<void> askPermission() => _phone.askPermission();

  @override
  Future<void> show({
    required String title,
    required String body,
    required int count,
    required String channelName,
  }) async {
    if (!await _phone.ready()) return;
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
    if (!await _phone.ready()) return;
    try {
      await _plugin.cancel(id: _id);
      await _plugin.cancel(id: _sentId, tag: _sentTag);
    } catch (_) {
      // Nothing to take away.
    }
  }
}
