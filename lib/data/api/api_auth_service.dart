import 'package:dio/dio.dart';

import '../../models/member.dart';
import '../../services/auth_service.dart';
import 'api_client.dart';
import 'api_errors.dart';

/// Signs members in against the club's API.
class ApiAuthService implements AuthService {
  ApiAuthService(this._api);

  final ApiClient _api;

  @override
  Future<Member> signIn({
    required String login,
    required String password,
    bool remember = true,
  }) async {
    try {
      final body = await _api.post<Map<String, dynamic>>(
        '/auth/login',
        data: {'email': login.trim(), 'password': password},
      );
      return await _api.session.open(body!, remember: remember);
    } on DioException catch (error) {
      throw AuthException(signInFailure(error));
    }
  }

  @override
  Future<Member?> restore() async {
    try {
      return await _api.session.resume();
    } on DioException {
      // The club cannot be reached: sign in by hand once it can.
      return null;
    }
  }

  @override
  Future<void> signOut() async {
    final token = _api.session.refreshToken;
    await _api.session.close();
    if (token == null) return;
    try {
      await _api.post<void>('/auth/logout', data: {'refreshToken': token});
    } on DioException {
      // Signed out here regardless; the token simply expires at the club.
    }
  }

  @override
  Stream<void> get sessionEnded => _api.session.ended;
}
