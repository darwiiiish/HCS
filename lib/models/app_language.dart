import 'package:flutter/widgets.dart';

/// A language the app is offered in. Which of these a member may switch
/// between is the club's choice, made per member on the admin website.
enum AppLanguage {
  english('en', 'English'),
  arabic('ar', 'العربية'),
  hebrew('he', 'עברית');

  const AppLanguage(this.code, this.nativeName);

  /// How the API and the locale spell it.
  final String code;

  /// Its name in itself, as the language menu lists it whatever language
  /// the app is in, so a member can always find their own.
  final String nativeName;

  Locale get locale => Locale(code);

  bool get isRightToLeft => this != english;

  /// Whether its letters join up, so that spacing them out pulls words
  /// apart: Arabic is set without letter spacing.
  bool get joinsLetters => this == arabic;

  static AppLanguage? fromCode(String? code) {
    for (final language in values) {
      if (language.code == code) return language;
    }
    return null;
  }
}
