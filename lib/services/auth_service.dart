import '../models/app_language.dart';
import '../models/member.dart';

/// Signs a member in to the stable, keeps them signed in, and keeps the app's
/// picture of them current. The portal, the menu and the app's language
/// depend on this, not on how the club checks credentials.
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
  /// (or it has expired). Throws [ClubUnreachable] when there is one but the
  /// club cannot be asked about it, so the session is kept for a retry.
  Future<Member?> restore();

  Future<void> signOut();

  /// Fires when the club ends the session from its side: the member was
  /// deactivated, their password reset, or the session ran out.
  Stream<void> get sessionEnded;

  /// The signed-in member, each time they sign in, their session is picked
  /// back up, or the club changes them (an admin allowing them another
  /// language, say). Broadcast.
  Stream<Member> get member;

  /// Switches the member to [language], one of [Member.languages], and
  /// resolves to them as the club now has them. Throws if the club refuses
  /// or cannot be reached.
  Future<Member> setLanguage(AppLanguage language);
}

/// Why signing in did not work.
enum AuthFailure {
  /// The email and password do not match a member.
  wrongCredentials,

  /// What was typed is not an email address the club would have.
  badEmail,

  /// Too many tries in a row; the club is making the member wait.
  tooManyAttempts,

  /// The club could not be reached.
  unreachable,

  /// Anything else.
  unknown,
}

/// Signing in did not work, and [reason] is why.
class AuthException implements Exception {
  const AuthException(this.reason);

  final AuthFailure reason;

  @override
  String toString() => 'Sign-in failed: ${reason.name}';
}

/// The club could not be reached to pick a remembered session back up.
/// [cause] is the underlying failure, for saying why in the member's words.
class ClubUnreachable implements Exception {
  const ClubUnreachable(this.cause);

  final Object cause;

  @override
  String toString() => 'Club unreachable: $cause';
}
