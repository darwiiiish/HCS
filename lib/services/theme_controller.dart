import 'package:flutter/material.dart';

import '../theme/app_colors.dart';
import 'app_preferences.dart';

/// Whether the app is drawn light or dark.
///
/// The member picks it from the menu ([choose]), and this phone keeps it:
/// unlike the language, it is a matter of the screen in their hand rather
/// than of their membership, so the club is not told. [ThemeMode.system]
/// follows the phone's own setting, and changes with it.
///
/// It sets [AppColors.palette], which every screen draws from, and tells its
/// listeners so the app is built again in the new one.
class ThemeController extends ChangeNotifier with WidgetsBindingObserver {
  ThemeController({ThemeMode initial = ThemeMode.dark}) : _mode = initial {
    AppColors.palette = _paletteFor(initial);
    WidgetsBinding.instance.addObserver(this);
  }

  ThemeMode _mode;

  ThemeMode get mode => _mode;

  /// The palette the app is in now.
  AppPalette get palette => AppColors.palette;

  void choose(ThemeMode mode) {
    if (mode == _mode) return;
    _mode = mode;
    AppPreferences.setThemeMode(mode);
    AppColors.palette = _paletteFor(mode);
    notifyListeners();
  }

  @override
  void didChangePlatformBrightness() {
    if (_mode != ThemeMode.system) return;
    final palette = _paletteFor(_mode);
    if (palette == AppColors.palette) return;
    AppColors.palette = palette;
    notifyListeners();
  }

  static AppPalette _paletteFor(ThemeMode mode) => switch (mode) {
    ThemeMode.dark => AppPalette.dark,
    ThemeMode.light => AppPalette.light,
    ThemeMode.system =>
      WidgetsBinding.instance.platformDispatcher.platformBrightness ==
              Brightness.light
          ? AppPalette.light
          : AppPalette.dark,
  };

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }
}

/// Puts a [ThemeController] where the menu can reach it.
class ThemeScope extends InheritedNotifier<ThemeController> {
  const ThemeScope({
    super.key,
    required ThemeController controller,
    required super.child,
  }) : super(notifier: controller);

  static ThemeController? maybeOf(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<ThemeScope>()?.notifier;
}
