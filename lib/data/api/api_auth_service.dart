import 'dart:async';

import 'package:dio/dio.dart';

import '../../models/app_language.dart';
import '../../models/member.dart';
import '../../services/auth_service.dart';
import '../stable_update.dart';
import 'api_client.dart';
import 'api_errors.dart';

/// Signs members in against the club's API, and follows the signed-in member
/// as the club changes them: [member] carries each session's member, and the
/// member read again whenever the club says they changed.
class ApiAuthService implements AuthService {
  ApiAuthService(this._api, {required Stream<StableUpdate> updates}) {
    _api.session.members.listen(_member.add);
    updates.where((update) => update.touchesProfile).listen((_) => _reload());
  }

  final ApiClient _api;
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

  /// Reads the signed-in member again, after the club changed them.
  Future<void> _reload() async {
    if (!_api.session.isOpen) return;
    try {
      _member.add(Member.fromJson(await _api.get<Map<String, dynamic>>('/me')));
    } on DioException {
      // Read again the next time the club says they changed, or they sign in.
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
      // The club cannot be reached. The session is still stored; say so, so
      // the member can try again rather than being asked to sign in.
      throw ClubUnreachable(error);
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
