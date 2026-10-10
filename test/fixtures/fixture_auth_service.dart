import 'dart:async';

import 'package:hcs_app/models/app_language.dart';
import 'package:hcs_app/models/member.dart';
import 'package:hcs_app/services/auth_service.dart';

/// Lets anyone in, after [delay], as the member with the email typed in,
/// except with [rejectPassword], which it refuses. Tests [endSession] to act
/// as the club signing the member out, set [unreachable] to act as a club
/// that cannot be reached when the app opens, and [clubChanges] to act as an
/// admin changing the member.
///
/// Like the club's, it hands out each signed-in member on [member], and keeps
/// the language they pick; [languages] are the ones the club allows them.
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

  /// While set, [restore] fails with this as the reason the club could not
  /// be reached.
  Object? unreachable;

  /// The languages a member who signs in is allowed.
  final List<AppLanguage> languages;

  /// While true, [setLanguage] fails as a club that cannot be reached would.
  bool refuseLanguage = false;

  bool signedOut = false;
  final _ended = StreamController<void>.broadcast();
  final _member = StreamController<Member>.broadcast();
  Member? _current;

  void endSession() => _ended.add(null);

  /// The club changes the signed-in member to [member], and says so.
  void clubChanges(Member member) => _emit(member);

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
    if (cause != null) throw ClubUnreachable(cause);
    final member = remembered;
    return member == null ? null : _emit(member);
  }

  @override
  Future<void> signOut() async => signedOut = true;

  @override
  Stream<void> get sessionEnded => _ended.stream;

  @override
  Stream<Member> get member => _member.stream;

  @override
  Future<Member> setLanguage(AppLanguage language) async {
    final current = _current;
    if (refuseLanguage || current == null) {
      throw StateError('The club refused the language');
    }
    return _emit(current.withLanguage(language));
  }

  Member _emit(Member member) {
    _current = member;
    _member.add(member);
    return member;
  }
}
