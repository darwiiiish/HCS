import 'package:flutter/foundation.dart';
import 'package:hcs_app/services/support_alerts.dart';

/// The phone's notifications, kept in a list instead of shown.
class FakeSupportAlerts implements SupportAlerts {
  /// Each notification shown, as "title: body (count)".
  final shown = <String>[];
  int cleared = 0;
  VoidCallback? tap;

  @override
  set onTap(VoidCallback? callback) => tap = callback;

  @override
  Future<void> askPermission() async {}

  @override
  Future<void> show({
    required String title,
    required String body,
    required int count,
    required String channelName,
  }) async => shown.add('$title: $body ($count)');

  @override
  Future<void> clear() async => cleared++;
}
