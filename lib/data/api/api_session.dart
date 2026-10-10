import 'dart:async';

import 'package:dio/dio.dart';

import '../../models/member.dart';
import 'token_store.dart';

/// The signed-in member's tokens: a short-lived access token for every
/// request and socket, and the refresh token that gets the next one.
///
/// The refresh token is kept in [TokenStore] only when the member asked to
/// be remembered; otherwise the session ends with the app.
class ApiSession {
  ApiSession({required this.dio, required this.store});

  /// A client with no session interceptor, for the token calls themselves.
  final Dio dio;
  final TokenStore store;

  String? _accessToken;
  String? _refreshToken;
  bool _remember = true;
  Future<bool>? _refreshing;

  final _accessTokens = StreamController<String?>.broadcast();
  final _ended = StreamController<void>.broadcast();
  final _members = StreamController<Member>.broadcast();

  String? get accessToken => _accessToken;

  String? get refreshToken => _refreshToken;

  bool get isOpen => _refreshToken != null;

  /// Every new access token, and null when the session closes. The socket
  /// follows this to connect, re-authenticate and disconnect.
  Stream<String?> get accessTokens => _accessTokens.stream;

  /// Fires when the club ended the session, not the member.
  Stream<void> get ended => _ended.stream;

  /// The member each session that opens belongs to, as the club sent them.
  Stream<Member> get members => _members.stream;

  /// Takes up the session in a sign-in or refresh response.
  Future<Member> open(
    Map<String, dynamic> body, {
    required bool remember,
  }) async {
    _remember = remember;
    await _take(body);
    final member = Member.fromJson(body['user'] as Map<String, dynamic>);
    _members.add(member);
    return member;
  }

  /// Picks a remembered session back up, or returns null if there is none
  /// or the club no longer accepts it.
  Future<Member?> resume() async {
    final stored = await store.read();
    if (stored == null) return null;
    _refreshToken = stored;
    _remember = true;
    try {
      final response = await dio.post<Map<String, dynamic>>(
        '/auth/refresh',
        data: {'refreshToken': stored},
      );
      return await open(response.data!, remember: true);
    } on DioException catch (error) {
      if (error.response?.statusCode == 401) {
        await close();
        return null;
      }
      // Offline or the club unreachable: keep the token for next time, but
      // there is no session to show yet.
      _refreshToken = null;
      rethrow;
    }
  }

  /// Swaps the refresh token for a new pair. Concurrent callers share one
  /// request. False when the club refused it, which ends the session.
  Future<bool> refresh() =>
      _refreshing ??= _refresh().whenComplete(() => _refreshing = null);

  Future<bool> _refresh() async {
    final token = _refreshToken;
    if (token == null) return false;
    try {
      final response = await dio.post<Map<String, dynamic>>(
        '/auth/refresh',
        data: {'refreshToken': token},
      );
      await _take(response.data!);
      return true;
    } on DioException catch (error) {
      if (error.response?.statusCode == 401) {
        await end();
        return false;
      }
      rethrow;
    }
  }

  /// Forgets the session on this device.
  Future<void> close() async {
    final wasOpen = isOpen || _accessToken != null;
    _accessToken = null;
    _refreshToken = null;
    await store.write(null);
    if (wasOpen) _accessTokens.add(null);
  }

  /// The club ended the session: forget it and say so.
  Future<void> end() async {
    if (!isOpen) return;
    await close();
    _ended.add(null);
  }

  Future<void> _take(Map<String, dynamic> body) async {
    _accessToken = body['accessToken'] as String;
    _refreshToken = body['refreshToken'] as String;
    await store.write(_remember ? _refreshToken : null);
    _accessTokens.add(_accessToken);
  }
}
