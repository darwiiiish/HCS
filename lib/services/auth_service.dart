import '../models/member.dart';

/// Signs a member in to the stable and keeps them signed in. The portal and
/// the menu depend on this, not on how the club checks credentials.
abstract interface class AuthService {
  /// Resolves to the member [login] belongs to once the credentials are
  /// accepted; throws an [AuthException] saying why when they are not.
  /// With [remember] the session outlives the app being closed.
  Future<Member> signIn({
    required String login,
    required String password,
    bool remember = true,
  });

  /// The member a remembered session belongs to, or null when there is none
  /// (or it has expired).
  Future<Member?> restore();

  Future<void> signOut();

  /// Fires when the club ends the session from its side: the member was
  /// deactivated, their password reset, or the session ran out.
  Stream<void> get sessionEnded;
}

/// Why signing in did not work, in words for the member.
class AuthException implements Exception {
  const AuthException(this.message);

  final String message;

  @override
  String toString() => message;
}
