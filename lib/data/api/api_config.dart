import 'package:flutter/foundation.dart';

/// Where the club's API is, from `--dart-define=API_BASE_URL=...`.
///
/// Without one, a debug build talks to an API on the development machine:
/// `10.0.2.2` is that machine as seen from the Android emulator, and
/// `localhost` everywhere else. A release build has no default and must be
/// given the address.
String apiBaseUrl() {
  const configured = String.fromEnvironment('API_BASE_URL');
  if (configured.isNotEmpty) return configured;
  final onEmulator =
      !kIsWeb && defaultTargetPlatform == TargetPlatform.android;
  return onEmulator ? 'http://10.0.2.2:3000' : 'http://localhost:3000';
}

/// Where the club's media relay serves live camera video, from
/// `--dart-define=MEDIA_BASE_URL=...`; by default the API's host on port
/// 8888, which is where docker-compose puts it.
Uri mediaBaseUrl() {
  const configured = String.fromEnvironment('MEDIA_BASE_URL');
  if (configured.isNotEmpty) return Uri.parse(configured);
  return Uri.parse(apiBaseUrl()).replace(port: 8888, path: '/');
}
