import 'dart:async';

import 'package:dio/dio.dart';

import '../../models/app_language.dart';
import '../../models/member.dart';
import '../../services/auth_service.dart';
import '../stable_update.dart';
import 'api_client.dart';
import 'api_errors.dart';
import 'api_phone.dart';

/// Signs members in against HCS's API, and follows the signed-in member
/// as HCS changes them: [member] carries each session's member, and the
/// member read again whenever HCS says they changed.
class ApiAuthService implements AuthService {
  ApiAuthService(
    this._api, {
    required Stream<StableUpdate> updates,
    this._phone,
  }) {
    _api.session.members.listen(_member.add);
    updates.where((update) => update.touchesProfile).listen((_) => _reload());
  }

  final ApiClient _api;
  final ApiPhone? _phone;
  final _member = StreamController<Member>.broadcast();

  @override
  Stream<Member> get member => _member.stream;

  @override
  Future<Member> setLanguage(AppLanguage language) async {
    final body = await _api.patch<Map<String, dynamic>>(
      '/me/language',
      data: {'language': language.code},
    );
    final member = Member.fromJson(body!);
    _member.add(member);
    return member;
  }

  @override
  Future<void> requestAccess({
    required String name,
    required String email,
    required String message,
    required String subject,
    required AppLanguage language,
  }) async {
    // The same form the landing page files in HCS's Inbox.
    try {
      await _api.post<void>(
        '/contact',
        data: {
          'name': name.trim(),
          'email': email.trim(),
          'subject': subject,
          'message': message.trim(),
          'language': language.code,
        },
      );
    } on DioException catch (error) {
      throw AuthException(signInFailure(error));
    }
  }

  @override
  Future<void> requestPasswordReset({required String email}) async {
    try {
      await _api.post<void>(
        '/auth/forgot-password',
        data: {'email': email.trim()},
      );
    } on DioException catch (error) {
      throw AuthException(signInFailure(error));
    }
  }

  @override
  Future<void> checkResetCode({
    required String email,
    required String code,
  }) async {
    try {
      await _api.post<void>(
        '/auth/forgot-password/check',
        data: {'email': email.trim(), 'code': code},
      );
    } on DioException catch (error) {
      throw AuthException(resetFailure(error));
    }
  }

  @override
  Future<void> resetPassword({
    required String email,
    required String code,
    required String password,
  }) async {
    try {
      await _api.post<void>(
        '/auth/reset-password',
        data: {'email': email.trim(), 'code': code, 'password': password},
      );
    } on DioException catch (error) {
      throw AuthException(resetFailure(error));
    }
  }

  /// Reads the signed-in member again, after HCS changed them.
  Future<void> _reload() async {
    if (!_api.session.isOpen) return;
    try {
      _member.add(Member.fromJson(await _api.get<Map<String, dynamic>>('/me')));
    } on DioException {
      // Read again the next time HCS says they changed, or they sign in.
    }
  }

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
    } on DioException catch (error) {
      // HCS cannot be reached. The session is still stored; say so, so
      // the member can try again rather than being asked to sign in.
      throw HcsUnreachable(error);
    }
  }

  @override
  Future<void> signOut() async {
    // While still signed in: HCS stops notifying this phone.
    await _phone?.forget();
    final token = _api.session.refreshToken;
    await _api.session.close();
    if (token == null) return;
    try {
      await _api.post<void>('/auth/logout', data: {'refreshToken': token});
    } on DioException {
      // Signed out here regardless; the token simply expires at HCS.
    }
  }

  @override
  Future<void> deleteAccount({required String password}) async {
    try {
      await _api.session.leaving(() async {
        await _api.delete<void>('/me', data: {'password': password});
        // HCS has forgotten the phone and the session with the account.
        await _api.session.close();
      });
    } on DioException catch (error) {
      final body = error.response?.data;
      final details = body is Map ? body : const {};
      // HCS answers a wrong password with 403, so it never reads as the
      // session running out.
      if (error.response?.statusCode == 403) {
        throw AuthException(
          AuthFailure.wrongCredentials,
          attemptsLeft: (details['attemptsLeft'] as num?)?.toInt(),
        );
      }
      final failure = signInFailure(error);
      // Counted from the phone's own clock, which may not agree with HCS's.
      final wait = (details['retryAfterSeconds'] as num?)?.toInt();
      throw AuthException(
        failure,
        retryAt: failure == AuthFailure.tooManyAttempts && wait != null
            ? DateTime.now().add(Duration(seconds: wait))
            : null,
      );
    }
  }

  @override
  Stream<void> get sessionEnded => _api.session.ended;
}
