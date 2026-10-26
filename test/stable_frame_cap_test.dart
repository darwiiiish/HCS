import 'package:flutter_test/flutter_test.dart';
import 'package:hcs_app/config/stable_scene.dart';
import 'package:hcs_app/theme/stable_look.dart';
import 'package:hcs_app/widgets/stable_viewer/stable_stage_script.dart';

String _script({required bool capFrameRate}) => stableStageScript(
  viewerId: 'yard',
  capPixelDensity: true,
  capFrameRate: capFrameRate,
  camera: kStableCamera,
  turntablePattern: kTurntableNodes,
  keyLight: kStableKeyLight,
  faceLight: kStableFaceLight,
  rendering: kStableRendering,
  look: StableLook.night,
);

void main() {
  group('the yard page redraws no faster than it needs to', () {
    test('on a phone it answers frame requests at the idle or active rate', () {
      final js = _script(capFrameRate: true);

      expect(js, contains('window.requestAnimationFrame = function'));
      expect(js, contains('window.cancelAnimationFrame = function'));
      expect(js, contains('1000 / $kStageIdleFps'));
      expect(js, contains('1000 / $kStageActiveFps'));
      expect(kStageIdleFps, lessThan(kStageActiveFps));
    });

    test('what moves fast asks for the full rate', () {
      final js = _script(capFrameRate: true);

      // The ring turning, the light fading and a finger on the stage.
      expect(
        'window.__stageBoost('.allMatches(js).length,
        greaterThanOrEqualTo(3),
      );
      expect(js, contains('window.__stageBoostTo(1200)'));
    });

    test('the cap is installed before anything asks for a frame', () {
      final js = _script(capFrameRate: true);

      expect(
        js.indexOf('window.requestAnimationFrame = function'),
        lessThan(js.indexOf('requestAnimationFrame(step)')),
      );
    });

    test('on the web the page is left alone, with no-op boosts', () {
      final js = _script(capFrameRate: false);

      expect(js, isNot(contains('window.requestAnimationFrame = function')));
      expect(js, contains('window.__stageBoost = function () {}'));
      expect(js, contains('window.__stageBoostTo = function () {}'));
    });
  });
}
