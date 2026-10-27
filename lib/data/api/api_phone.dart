import 'package:dio/dio.dart';

import 'api_client.dart';

/// The phone the app runs on, as HCS knows it for notifications: registered
/// for the member signed in on it, forgotten when they sign out, so the next
/// person to use the phone does not get their notifications.
class ApiPhone {
  ApiPhone(this._api);

  final ApiClient _api;
  String? _token;

  Future<void> register(String token, String platform) async {
    await _api.put<void>(
      '/me/devices',
      data: {'token': token, 'platform': platform},
    );
    _token = token;
  }

  /// Best effort, while the session is still open: should it fail, HCS
  /// gives the phone to whoever signs in on it next.
  Future<void> forget() async {
    final token = _token;
    _token = null;
    if (token == null || !_api.session.isOpen) return;
    try {
      await _api.delete<void>('/me/devices', data: {'token': token});
    } on DioException {
      // As above.
    }
  }
}
