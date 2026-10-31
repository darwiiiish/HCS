import '../models/app_language.dart';
import '../models/member.dart';

/// Signs a member in to the stable, keeps them signed in, and keeps the app's
/// picture of them current. The portal, the menu and the app's language
/// depend on this, not on how HCS checks credentials.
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
  /// (or it has expired). Throws [HcsUnreachable] when there is one but the
  /// HCS cannot be asked about it, so the session is kept for a retry.
  Future<Member?> restore();

  Future<void> signOut();

  /// Deletes the signed-in member's account, confirmed with their
  /// [password], and ends the session. HCS keeps it disabled until it
  /// restores it or deletes it for good. Throws an [AuthException] saying
  /// why when HCS did not: [AuthFailure.wrongCredentials] for a wrong
  /// password, with the tries left in [AuthException.attemptsLeft];
  /// [AuthFailure.tooManyAttempts] while deleting is held back, until
  /// [AuthException.retryAt]; [AuthFailure.unreachable] when it cannot be
  /// reached.
  Future<void> deleteAccount({required String password});

  /// Fires when HCS ends the session from its side: the member was
  /// deactivated, their password reset, or the session ran out.
  Stream<void> get sessionEnded;

  /// The signed-in member, each time they sign in, their session is picked
  /// back up, or HCS changes them (an admin allowing them another
  /// language, say). Broadcast.
  Stream<Member> get member;

  /// Switches the member to [language], one of [Member.languages], and
  /// resolves to them as HCS now has them. Throws if HCS refuses
  /// or cannot be reached.
  Future<Member> setLanguage(AppLanguage language);

  /// Sends HCS a request from someone who is not a member yet, to be
  /// answered by email. Throws an [AuthException]
  /// saying why when HCS did not take it: [AuthFailure.badEmail] for an
  /// address it would not accept, [AuthFailure.tooManyAttempts] when the
  /// same address has written too often, [AuthFailure.unreachable] when it
  /// cannot be reached.
  Future<void> requestAccess({
    required String name,
    required String email,
    required String message,
    required String subject,
    required AppLanguage language,
  });

  /// Emails a six-digit code to the member with [email], to prove the address
  /// is theirs before they choose a new password. HCS answers the same for an
  /// address that is not a member's, so this says nothing about who is one.
  /// Throws an [AuthException] saying why when HCS did not take it, as for
  /// [requestAccess].
  Future<void> requestPasswordReset({required String email});

  /// Resolves when [code] is the one emailed to [email]; throws an
  /// [AuthException] with [AuthFailure.badCode] when it is wrong or has
  /// expired. The code stays good for [resetPassword].
  Future<void> checkResetCode({required String email, required String code});

  /// Sets [password] as the new password of the member with [email], on
  /// proof of the emailed [code], and signs them out everywhere. Throws like
  /// [checkResetCode].
  Future<void> resetPassword({
    required String email,
    required String code,
    required String password,
  });
}

/// The shortest password HCS accepts.
const minPasswordLength = 8;

/// How many digits the emailed reset code has.
const resetCodeLength = 6;

/// Why signing in did not work.
enum AuthFailure {
  /// The email and password do not match a member.
  wrongCredentials,

  /// What was typed is not an email address HCS would have.
  badEmail,

  /// Too many tries in a row; HCS is making the member wait.
  tooManyAttempts,

  /// HCS could not be reached.
  unreachable,

  /// The emailed code is wrong, or has expired or been used up.
  badCode,

  /// Anything else.
  unknown,
}

/// Signing in did not work, and [reason] is why.
class AuthException implements Exception {
  const AuthException(this.reason, {this.attemptsLeft, this.retryAt});

  final AuthFailure reason;

  /// For a wrong password, how many more tries HCS allows before it makes
  /// the member wait, when it says.
  final int? attemptsLeft;

  /// For too many tries, when the member may try again, when HCS says.
  final DateTime? retryAt;

  @override
  String toString() => 'Sign-in failed: ${reason.name}';
}

/// HCS could not be reached to pick a remembered session back up.
/// [cause] is the underlying failure, for saying why in the member's words.
class HcsUnreachable implements Exception {
  const HcsUnreachable(this.cause);

  final Object cause;

  @override
  String toString() => 'HCS unreachable: $cause';
}
