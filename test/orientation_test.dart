import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hcs_app/main.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test(
    'the app asks the phone to stay upright, whichever way it is turned',
    () async {
      final calls = <MethodCall>[];
      TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
          .setMockMethodCallHandler(SystemChannels.platform, (call) async {
            calls.add(call);
            return null;
          });
      addTearDown(
        () => TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
            .setMockMethodCallHandler(SystemChannels.platform, null),
      );

      await lockToPortrait();

      final lock = calls.singleWhere(
        (call) => call.method == 'SystemChrome.setPreferredOrientations',
      );
      expect(lock.arguments, ['DeviceOrientation.portraitUp']);
    },
  );
}
