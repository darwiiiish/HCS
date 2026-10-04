import '../models/member.dart';

/// Signs a member in to the stable. The portal depends on this, not on how
/// the club checks credentials, so the real sign-in can replace
/// [DemoAuthService] without the screen changing.
abstract interface class AuthService {
  /// Resolves to the member [login] belongs to once the credentials are
  /// accepted.
  Future<Member> signIn({required String login, required String password});
}

/// Stands in for the club's sign-in until it exists: it takes as long as a
/// round trip would, then lets anyone in with what they typed.
class DemoAuthService implements AuthService {
  const DemoAuthService({this.delay = const Duration(seconds: 1)});

  final Duration delay;

  @override
  Future<Member> signIn({required String login, required String password}) =>
      Future.delayed(delay, () => Member(login: login.trim()));
}
