import 'dart:async';

import 'package:flutter/widgets.dart';

import '../models/app_language.dart';
import '../models/member.dart';
import '../theme/type_face.dart';
import 'app_preferences.dart';
import 'auth_service.dart';

/// Which language the app is in, and which the member may switch it to.
///
/// The club decides the second, per member, on the admin website: the
/// member's [Member.languages] arrive with them through [AuthService.member]
/// each time they sign in, and again whenever an admin changes them. The
/// member picks among those from the menu ([choose]); the club keeps that
/// choice, so it follows them to another phone.
///
/// Before anyone has signed in, the app is in whatever language it was last
/// in on this phone, so the portal greets a returning member in theirs.
class LanguageController extends ChangeNotifier {
  LanguageController({
    required AuthService auth,
    AppLanguage initial = AppLanguage.english,
  }) : _auth = auth,
       _current = initial,
       _available = [initial] {
    Typesetting.letterSpacing = !initial.joinsLetters;
    _members = auth.member.listen(adopt);
  }

  final AuthService _auth;
  late final StreamSubscription<Member> _members;

  AppLanguage _current;
  List<AppLanguage> _available;

  AppLanguage get current => _current;

  Locale get locale => _current.locale;

  /// The languages the signed-in member may switch between, in the club's
  /// order; just [current] before anyone has signed in.
  List<AppLanguage> get available => List.unmodifiable(_available);

  /// Whether there is anything to switch between, so the menu offers it.
  bool get canSwitch => _available.length > 1;

  /// Takes up [member]'s languages: the ones they may use, and the one they
  /// last picked (or the club's first, if that one is no longer allowed).
  void adopt(Member member) {
    _available = member.languages;
    _set(
      member.languages.contains(member.language)
          ? member.language
          : member.languages.first,
    );
    notifyListeners();
  }

  /// Switches the app to [language] straight away and tells the club; if the
  /// club refuses, or cannot be reached, switches back and rethrows.
  Future<void> choose(AppLanguage language) async {
    if (language == _current || !_available.contains(language)) return;
    final previous = _current;
    _set(language);
    notifyListeners();
    try {
      await _auth.setLanguage(language);
    } catch (_) {
      _set(previous);
      notifyListeners();
      rethrow;
    }
  }

  void _set(AppLanguage language) {
    if (language == _current) return;
    _current = language;
    Typesetting.letterSpacing = !language.joinsLetters;
    AppPreferences.setLanguage(language);
  }

  @override
  void dispose() {
    _members.cancel();
    super.dispose();
  }
}

/// Puts a [LanguageController] where the menu can reach it.
class LanguageScope extends InheritedNotifier<LanguageController> {
  const LanguageScope({
    super.key,
    required LanguageController controller,
    required super.child,
  }) : super(notifier: controller);

  static LanguageController? maybeOf(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<LanguageScope>()?.notifier;
}
