// The app's Firebase project, which carries HCS's notifications about a
// member's horse to the phone even while the app is closed
// (lib/services/firebase_phone_push.dart).
//
// This stand-in has no project, so the app runs without those
// notifications. To turn them on, with the Firebase CLI signed in to the
// HCS Google account, run once from the project folder:
//
//   dart pub global activate flutterfire_cli
//   flutterfire configure --platforms=android,ios
//
// It replaces this file with the project's settings and adds
// android/app/google-services.json and ios/Runner/GoogleService-Info.plist.
// Commit all three. The server needs the project's service-account key
// too (FIREBASE_* in .env.example), and iPhones need the APNs key uploaded
// to Firebase (Project settings → Cloud Messaging).

import 'package:firebase_core/firebase_core.dart';

class DefaultFirebaseOptions {
  /// None yet: Firebase is not set up, and the app goes without it.
  static FirebaseOptions get currentPlatform =>
      throw UnsupportedError('No Firebase project yet: see firebase_options.dart');
}
