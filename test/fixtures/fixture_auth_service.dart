import 'dart:async';

import 'package:hcs_app/models/app_language.dart';
import 'package:hcs_app/models/member.dart';
import 'package:hcs_app/services/auth_service.dart';

/// Lets anyone in, after [delay], as the member with the email typed in,
/// except with [rejectPassword], which it refuses. Tests [endSession] to act
/// as HCS signing the member out, set [unreachable] to act as HCS
/// that cannot be reached when the app opens, and [hcsChanges] to act as an
/// admin changing the member.
///
/// Like HCS's, it hands out each signed-in member on [member], and keeps
/// the language they pick; [languages] are the ones HCS allows them.
class FixtureAuthService implements AuthService {
  FixtureAuthService({
    this.delay = const Duration(seconds: 1),
    this.remembered,
    this.rejectPassword,
    this.unreachable,
    this.languages = const [AppLanguage.english],
  });

  final Duration delay;

  /// The member [restore] finds, as if they had been remembered.
  final Member? remembered;

  final String? rejectPassword;

  /// While set, [restore] fails with this as the reason HCS could not
  /// be reached.
  Object? unreachable;

  /// The languages a member who signs in is allowed.
  final List<AppLanguage> languages;

  /// While true, [setLanguage] fails as HCS that cannot be reached would.
  bool refuseLanguage = false;

  bool signedOut = false;
  final _ended = StreamController<void>.broadcast();
  final _member = StreamController<Member>.broadcast();
  Member? _current;

  void endSession() => _ended.add(null);

  /// HCS changes the signed-in member to [member], and says so.
  void hcsChanges(Member member) => _emit(member);

  @override
  Future<Member> signIn({
    required String login,
    required String password,
    bool remember = true,
  }) => Future.delayed(delay, () {
    if (password == rejectPassword) {
      throw const AuthException(AuthFailure.wrongCredentials);
    }
    return _emit(
      Member(id: 'member-1', email: login.trim(), languages: languages),
    );
  });

  @override
  Future<Member?> restore() async {
    final cause = unreachable;
    if (cause != null) throw HcsUnreachable(cause);
    final member = remembered;
    return member == null ? null : _emit(member);
  }

  @override
  Future<void> signOut() async => signedOut = true;

  /// Whether [deleteAccount] deleted the account, and the failure it is to
  /// raise instead while [refuseDelete] is set.
  bool accountDeleted = false;
  AuthFailure? refuseDelete;

  /// Runs while a delete is under way, before it answers.
  Future<void> Function()? whileDeleting;

  /// As HCS: every third wrong password in a row holds deleting back for
  /// [deleteHold].
  Duration deleteHold = const Duration(hours: 1);
  int _wrongDeletes = 0;
  DateTime? _deleteHeldUntil;

  @override
  Future<void> deleteAccount({required String password}) async {
    if (refuseDelete != null) throw AuthException(refuseDelete!);
    final held = _deleteHeldUntil;
    if (held != null && held.isAfter(DateTime.now())) {
      throw AuthException(AuthFailure.tooManyAttempts, retryAt: held);
    }
    if (password == rejectPassword) {
      if (++_wrongDeletes < 3) {
        throw AuthException(
          AuthFailure.wrongCredentials,
          attemptsLeft: 3 - _wrongDeletes,
        );
      }
      _wrongDeletes = 0;
      final until = _deleteHeldUntil = DateTime.now().add(deleteHold);
      throw AuthException(AuthFailure.tooManyAttempts, retryAt: until);
    }
    await whileDeleting?.call();
    accountDeleted = true;
  }

  @override
  Stream<void> get sessionEnded => _ended.stream;

  @override
  Stream<Member> get member => _member.stream;

  @override
  Future<Member> setLanguage(AppLanguage language) async {
    final current = _current;
    if (refuseLanguage || current == null) {
      throw StateError('HCS refused the language');
    }
    // HCS answers with the member as they now are.
    return _emit(
      Member(
        id: current.id,
        email: current.email,
        fullName: current.fullName,
        role: current.role,
        plan: current.plan,
        languages: current.languages,
        language: language,
      ),
    );
  }

  /// What [requestAccess] was given, one map per request, and the failure it
  /// is to raise instead while [refuseRequest] is set.
  final requests = <Map<String, String>>[];
  AuthFailure? refuseRequest;

  @override
  Future<void> requestAccess({
    required String name,
    required String email,
    required String message,
    required String subject,
    required AppLanguage language,
  }) async {
    final failure = refuseRequest;
    if (failure != null) throw AuthException(failure);
    requests.add({
      'name': name,
      'email': email,
      'message': message,
      'subject': subject,
      'language': language.code,
    });
  }

  /// The emails [requestPasswordReset] was asked to send a code to, and the
  /// failure it is to raise instead while [refuseReset] is set.
  final resetRequests = <String>[];
  AuthFailure? refuseReset;

  /// The code HCS "emailed", which [checkResetCode] and [resetPassword]
  /// accept.
  String resetCode = '123456';

  /// What [resetPassword] was given, one map per password changed.
  final passwordResets = <Map<String, String>>[];

  @override
  Future<void> requestPasswordReset({required String email}) async {
    final failure = refuseReset;
    if (failure != null) throw AuthException(failure);
    resetRequests.add(email);
  }

  @override
  Future<void> checkResetCode({
    required String email,
    required String code,
  }) async {
    if (code != resetCode) throw const AuthException(AuthFailure.badCode);
  }

  @override
  Future<void> resetPassword({
    required String email,
    required String code,
    required String password,
  }) async {
    await checkResetCode(email: email, code: code);
    passwordResets.add({'email': email, 'code': code, 'password': password});
  }

  Member _emit(Member member) {
    _current = member;
    _member.add(member);
    return member;
  }
}
