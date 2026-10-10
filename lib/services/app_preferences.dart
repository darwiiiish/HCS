import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart' show ThemeMode;
import 'package:shared_preferences/shared_preferences.dart';

import '../models/app_language.dart';

/// The member's settings that outlive the app on this phone.
///
/// Every read falls back to a default and every write is best effort: a
/// phone whose preference store cannot be reached (or a widget test, which
/// has none) behaves as it would on first launch, and nothing waits on a
/// write.
abstract final class AppPreferences {
  static const _soundKey = 'hcs.soundEnabled';
  static const _stableTipsKey = 'hcs.stableTipsSeen';
  static const _languageKey = 'hcs.language';
  static const _themeModeKey = 'hcs.themeMode';

  /// Per member, so a second member signing in on this phone still gets
  /// their own first tour.
  static String _academyKey(String memberId) => 'hcs.academySeen.$memberId';

  /// The language the app was last in on this phone, so it opens in it
  /// before anyone has signed in; null on first launch.
  static Future<AppLanguage?> language() async {
    try {
      final preferences = await SharedPreferences.getInstance();
      return AppLanguage.fromCode(preferences.getString(_languageKey));
    } catch (error) {
      debugPrint('Preference $_languageKey could not be read: $error');
      return null;
    }
  }

  static Future<void> setLanguage(AppLanguage language) async {
    try {
      final preferences = await SharedPreferences.getInstance();
      await preferences.setString(_languageKey, language.code);
    } catch (error) {
      debugPrint('Preference $_languageKey could not be saved: $error');
    }
  }

  /// Light, dark or the phone's own, as last picked from the menu on this
  /// phone; null until the member picks one.
  static Future<ThemeMode?> themeMode() async {
    try {
      final preferences = await SharedPreferences.getInstance();
      return ThemeMode.values.asNameMap()[preferences.getString(_themeModeKey)];
    } catch (error) {
      debugPrint('Preference $_themeModeKey could not be read: $error');
      return null;
    }
  }

  static Future<void> setThemeMode(ThemeMode mode) async {
    try {
      final preferences = await SharedPreferences.getInstance();
      await preferences.setString(_themeModeKey, mode.name);
    } catch (error) {
      debugPrint('Preference $_themeModeKey could not be saved: $error');
    }
  }

  /// Whether the stable plays its sound. On until the member turns it off.
  static Future<bool> soundEnabled() => _read(_soundKey, fallback: true);

  static void setSoundEnabled(bool enabled) => _write(_soundKey, enabled);

  /// Whether the member has dismissed the tips on how to use the stable.
  /// Counted as seen when it cannot be read, since a dismissal could not be
  /// kept either.
  static Future<bool> stableTipsSeen() =>
      _read(_stableTipsKey, fallback: true, missing: false);

  static void markStableTipsSeen() => _write(_stableTipsKey, true);

  /// Whether the member signed in as [memberId] has been through the
  /// Academy's tour on this phone. Counted as seen when it cannot be read,
  /// so a phone that cannot keep the answer does not open it every launch.
  static Future<bool> academySeen(String memberId) =>
      _read(_academyKey(memberId), fallback: true, missing: false);

  static void markAcademySeen(String memberId) =>
      _write(_academyKey(memberId), true);

  /// [key]'s value; [missing] when it was never written, [fallback] when the
  /// store cannot be read.
  static Future<bool> _read(
    String key, {
    required bool fallback,
    bool? missing,
  }) async {
    try {
      final preferences = await SharedPreferences.getInstance();
      return preferences.getBool(key) ?? missing ?? fallback;
    } catch (error) {
      debugPrint('Preference $key could not be read: $error');
      return fallback;
    }
  }

  static Future<void> _write(String key, bool value) async {
    try {
      final preferences = await SharedPreferences.getInstance();
      await preferences.setBool(key, value);
    } catch (error) {
      debugPrint('Preference $key could not be saved: $error');
    }
  }
}
