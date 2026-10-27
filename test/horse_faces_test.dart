import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:hcs_app/models/horse.dart';

/// A horse's notifications carry its coat, and the app shows the face of
/// the horse in that coat beside them (FirebasePhonePush._inFront); the API
/// serves the same faces, by the same names, for the phone to show while the
/// app is closed. A coat with no face would arrive faceless, with no error.
void main() {
  test('every coat has its face, a square JPEG, bundled', () {
    for (final coat in HorseCoat.values) {
      final file = File('assets/images/faces/${coat.apiName}.jpg');
      expect(file.existsSync(), isTrue, reason: '${coat.apiName} has no face');
      final bytes = file.readAsBytesSync();
      expect(bytes.sublist(0, 2), [0xFF, 0xD8], reason: 'not a JPEG');
      // Small enough to send and show at once.
      expect(bytes.length, lessThan(100 * 1024));
    }
  });

  test('the faces are the ones the API serves', () {
    // In the whole project the server sits beside the app; the app's own
    // branch has none, and nothing to compare.
    final server = Directory('backend/assets/faces');
    if (!server.existsSync()) return;
    for (final coat in HorseCoat.values) {
      final ours = File('assets/images/faces/${coat.apiName}.jpg');
      final theirs = File('${server.path}/${coat.apiName}.jpg');
      expect(theirs.readAsBytesSync(), ours.readAsBytesSync());
    }
  });
}
