import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hcs_app/data/api/api_auth_service.dart';
import 'package:hcs_app/data/api/api_client.dart';
import 'package:hcs_app/data/api/api_session.dart';
import 'package:hcs_app/data/api/token_store.dart';
import 'package:hcs_app/data/stable_update.dart';
import 'package:hcs_app/services/auth_service.dart';

/// Answers every request with [status] and [body], as HCS would, after
/// [first] if given.
class _Answer implements HttpClientAdapter {
  _Answer(this.status, this.body, {this.first});

  final int status;
  final Map<String, dynamic> body;
  final Future<void> Function()? first;

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    await first?.call();
    return ResponseBody.fromString(
      jsonEncode(body),
      status,
      headers: {
        Headers.contentTypeHeader: [Headers.jsonContentType],
      },
    );
  }

  @override
  void close({bool force = false}) {}
}

class _NoStore implements TokenStore {
  @override
  Future<String?> read() async => null;

  @override
  Future<void> write(String? token) async {}
}

ApiAuthService _answering(
  int status,
  Map<String, dynamic> body, {
  ApiSession? session,
  Future<void> Function()? first,
}) {
  session ??= ApiSession(dio: Dio(), store: _NoStore());
  final client = ApiClient(baseUrl: 'https://hcs.test', session: session);
  client.dio.httpClientAdapter = _Answer(status, body, first: first);
  return ApiAuthService(client, updates: const Stream<StableUpdate>.empty());
}

Future<AuthException> _deleteFails(ApiAuthService auth) async {
  try {
    await auth.deleteAccount(password: 'secret');
  } on AuthException catch (error) {
    return error;
  }
  fail('deleteAccount did not throw');
}

void main() {
  test('a wrong password says how many tries are left', () async {
    final error = await _deleteFails(
      _answering(403, {'message': 'Wrong password', 'attemptsLeft': 2}),
    );
    expect(error.reason, AuthFailure.wrongCredentials);
    expect(error.attemptsLeft, 2);
  });

  test('HCS ending the session before deleting answers is not news', () async {
    final session = ApiSession(dio: Dio(), store: _NoStore());
    await session.open({
      'accessToken': 'access',
      'refreshToken': 'refresh',
      'user': {'id': 'm', 'email': 'm@hcs.test'},
    }, remember: false);
    // HCS's word on the socket, ahead of the answer to the request.
    final auth = _answering(
      204,
      const {},
      session: session,
      first: session.end,
    );
    var ended = 0;
    auth.sessionEnded.listen((_) => ended++);

    await auth.deleteAccount(password: 'secret');
    await Future<void>.delayed(Duration.zero);
    expect(session.isOpen, isFalse);
    expect(ended, 0);

    // Any other time, it is.
    await session.open({
      'accessToken': 'access',
      'refreshToken': 'refresh',
      'user': {'id': 'm', 'email': 'm@hcs.test'},
    }, remember: false);
    await session.end();
    await Future<void>.delayed(Duration.zero);
    expect(ended, 1);
  });

  test('a hold says when the member may try again', () async {
    final before = DateTime.now();
    final error = await _deleteFails(
      _answering(429, {
        'message': 'Too many wrong passwords; try again later',
        'lockedUntil': '2026-11-01T12:00:00.000Z',
        'retryAfterSeconds': 3600,
      }),
    );
    expect(error.reason, AuthFailure.tooManyAttempts);
    final wait = error.retryAt!.difference(before);
    expect(wait.inSeconds, inInclusiveRange(3599, 3601));
  });
}
