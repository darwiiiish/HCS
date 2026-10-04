import 'dart:async';

import 'package:hcs_app/models/member.dart';
import 'package:hcs_app/services/auth_service.dart';

/// Lets anyone in, after [delay], as the member with the email typed in,
/// except with [rejectPassword], which it refuses. Tests [endSession] to act
/// as the club signing the member out.
class FixtureAuthService implements AuthService {
  FixtureAuthService({
    this.delay = const Duration(seconds: 1),
    this.remembered,
    this.rejectPassword,
  });

  final Duration delay;

  /// The member [restore] finds, as if they had been remembered.
  final Member? remembered;

  final String? rejectPassword;

  bool signedOut = false;
  final _ended = StreamController<void>.broadcast();

  void endSession() => _ended.add(null);

  @override
  Future<Member> signIn({
    required String login,
    required String password,
    bool remember = true,
  }) => Future.delayed(delay, () {
    if (password == rejectPassword) {
      throw const AuthException('That email and password do not match a member.');
    }
    return Member(id: 'member-1', email: login.trim());
  });

  @override
  Future<Member?> restore() async => remembered;

  @override
  Future<void> signOut() async => signedOut = true;

  @override
  Stream<void> get sessionEnded => _ended.stream;
}
