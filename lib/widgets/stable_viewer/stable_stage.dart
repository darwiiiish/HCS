import 'package:flutter/foundation.dart';

import '../../theme/stable_look.dart';

/// Runs one line of script in the page the stage's model-viewer lives in.
typedef StageScriptRunner = void Function(String code);

/// The screen's handle on the two things inside the 3D scene that
/// model-viewer's own attributes cannot reach: which parts of the model are
/// turning, and where the lamp over the bay at the front hangs.
///
/// ### What turns, and what must not
///
/// The camera stands on one mark and never moves. Stepping to another bay
/// revolves the stalls under it until the bay asked for is the one on the
/// mark.
///
/// Only the stalls. The floor, the stone walls, the pillars, the wall
/// lanterns and the yard's dressing are the building, and a building does not
/// move when you look at the next horse. This is not a detail: turn the whole
/// model and the walls sweep across the frame, and a wall sweeping across the
/// frame is the *same picture* as a camera walking round the yard. The
/// viewpoint would be fixed and would not look it. What sells a fixed
/// viewpoint is the scenery holding still while the ring inside it turns.
///
/// [StableViewer.turntablePattern] is the line between the two.
///
/// ### One horse in the yard, in its owner's coat
///
/// Only the horse in the bay on the mark is in the scene, wearing the coat
/// of whichever of the member's horses it stands for ([dress]). The other five are
/// taken out — not drawn, not skinned, and not reachable by a tap's ray — and
/// their bays stand empty until they are turned to. Each horse is a skinned
/// mesh of ~65k triangles, and model-viewer switches frustum culling off for
/// everything it loads, so a horse facing away from the camera cost as much
/// every frame as the one being looked at: five of them were nearly half of
/// the triangles in the yard.
///
/// ### Why the lamp is the other half
///
/// A ring that turns lets one light stay where it is and still be over the
/// selected stall, because the selected stall is always the one on the mark.
/// So [KeyLightRig.node] — in the .blend a shaft falling on the empty middle of
/// the yard, the one place in a stable nothing needs lighting — is moved over
/// the mark and pointed down at it. Whichever bay you turn to stands in it,
/// and the bays turning away fall back to the wall lanterns.
///
/// A second lamp is cloned from it and stood in front of the same mark, off to
/// one side of the camera and above what it is aimed at. The overhead key is
/// what says *this* bay; it is a poor light for anything vertical, and the
/// horse's face and the boards under the front rail are both vertical and both
/// turned to the camera. That is what the fill is for, and why it is off the
/// camera's axis: a lamp beside the lens would light them flat. See
/// [FaceLightRig.sideOffset].
///
/// ### How, and what happens if it fails
///
/// None of this is public API. The turn is arithmetic on each turning node's
/// position and rotation, run on a tween, and the nodes and the key light are
/// reached through the three.js scene that model-viewer keys onto the element
/// with a private symbol. A model-viewer upgrade can take that away — hence
/// the exact version pin in `pubspec.yaml`, which this now depends on for a
/// second reason.
///
/// If the scene cannot be reached the script stops trying after a second and
/// falls back to the `orientation` attribute, which can only turn the model as
/// one piece. Stepping still reaches every bay; the yard goes back to swinging
/// round with the stalls and the lamp stays over the middle — visibly the old
/// behaviour, which is the point at which somebody will look at this class
/// again. The screen is never told, because there is nothing it could do
/// differently.
class StableStage {
  /// Attached by [StableViewer] once its webview exists. Null before that,
  /// and in tests, where the screen's calls quietly do nothing.
  StageScriptRunner? _run;

  /// Element id of the model-viewer the script is attached to, so several
  /// stages on one page cannot drive each other.
  String? _viewerId;

  /// Points the stage at the page running the model-viewer [viewerId], whose
  /// scripts go through [run].
  void attach(StageScriptRunner run, String viewerId) {
    _run = run;
    _viewerId = viewerId;
  }

  /// Lets go of the page; calls after this quietly do nothing.
  void detach() {
    _run = null;
    _viewerId = null;
  }

  /// Puts the ring at [degrees] with no movement, with the horse of [bay]
  /// (1-based) the only one in the yard — or none, for [bay] 0 — rigging the
  /// lights on the way if this is the first call after a load.
  ///
  /// Safe to call before the model has finished arriving: the script waits for
  /// the scene and then seats the ring.
  void settle(double degrees, int bay) {
    _call('ready(${jsNumber(degrees)},$bay)');
  }

  /// Revolves the ring to [degrees] over [duration], easing in and out, and
  /// brings the horse of [bay] (1-based) — the bay the turn ends on — into the
  /// yard as it starts. The horse it turns away from stays until the turn
  /// ends, so neither is seen to vanish while it is in frame.
  ///
  /// [degrees] is not wrapped: the screen counts turns rather than bays, so
  /// stepping on past bay 6 asks for -360° and swings forwards, where -0°
  /// would wind the whole yard backwards to get to the same place.
  void turnTo(double degrees, int bay, Duration duration) {
    _call('spin(${jsNumber(degrees)},${duration.inMilliseconds},$bay)');
  }

  /// Dresses the horse of [bay] (1-based) in the coat [material], one of the
  /// coat materials the model carries (see [HorseCoat]).
  ///
  /// The ring has six bays and a member any number of horses, so a bay is
  /// dressed for whichever horse is about to stand in it: call this before
  /// [settle] or [turnTo] brings the bay forward, and the horse arrives in
  /// its own coat. Safe before the model has loaded; the script keeps the
  /// coat and puts it on once the horses exist.
  void dress(int bay, String material) {
    assert(RegExp(r'^\w+$').hasMatch(material), 'bad material: $material');
    _call('dress($bay,"$material")');
  }

  /// Moves the yard's light to [look] over [duration]: the lamps and the glow
  /// of the lantern bulbs go to its [StableLook.lampLevel] of what they were
  /// built at, and the exposure and the ambient to their scaled values.
  ///
  /// Nothing about the ring, the camera or the model is touched, and the model
  /// is not reloaded, so the yard stays where it is while the light changes.
  /// Safe to call before the scene is in reach: the script keeps the look and
  /// applies it once the lamps exist.
  void setLook(StableLook look, Duration duration) {
    _call(
      'setMood(${jsNumber(look.lampLevel)},${jsNumber(look.exposureScale)},'
      '${jsNumber(look.environmentIntensity)},${duration.inMilliseconds})',
    );
  }

  /// Plays [clip] — a greeting, a nudge or a rear-up — once from its first
  /// frame, then hands over to [idle] and loops that for as long as nothing
  /// else is asked for.
  ///
  /// The hand-over happens in the page, on model-viewer's `finished` event,
  /// so it lands on the clip's last frame rather than on a Dart timer's guess
  /// at it, and crossfades (model-viewer's 300ms) into the idle. A later
  /// [perform] or [rest] cancels whatever was playing or pending, so stepping
  /// off a bay mid-greeting cannot bring its idle back, and a greeting cut
  /// short by a nudge does not resume.
  void perform(String clip, {required String thenIdle}) {
    _call('perform(${_clip(clip)},${_clip(thenIdle)})');
  }

  /// Stops every clip, and any hand-over pending.
  void rest() {
    _call('rest()');
  }

  /// Called with the 1-based bay number of a horse the member has tapped: a
  /// touch that came down and lifted again in one place, and whose line of
  /// sight from the camera meets that horse's own body before anything else.
  ///
  /// A drag that orbits the camera is not a tap, and neither is a touch on
  /// the stall, the floor or the sky round the horse. Which horse it was is
  /// reported as it is; whether that one should react is the screen's call.
  ValueChanged<int>? onHorseTap;

  /// Called with the 1-based bay number of a horse whose idle has just
  /// started, or has just come back round to its first frame: after a
  /// greeting, a nudge or a rear-up hands over to it, and then once a loop.
  /// The idle's own sound starts over on it, so it stays on the horse's feet.
  ValueChanged<int>? onIdleLoop;

  /// `executeCustomJsCode` reaches the page as `customEvaluate('<code>')` on
  /// mobile, so the call has to be one line and carry no apostrophe of its
  /// own. Addressing the stage through the element keeps it to that.
  ///
  /// The guard is for the window between the page being handed to the webview
  /// and the script beside the element having run: a call that lands in it
  /// does nothing instead of throwing into a console nobody is reading.
  void _call(String method) {
    final id = _viewerId;
    if (id == null) return;
    _run?.call(
      'var el = document.getElementById("$id"); '
      'if (el && el.hcsStage) el.hcsStage.$method;',
    );
  }

  /// A number as JavaScript reads it.
  ///
  /// Dart prints whole doubles as `3.0`, which JavaScript reads back as 3 —
  /// fine — but prints infinities and NaN as words it does not. The screen
  /// cannot produce either; this is here so that if it ever did, the ring
  /// would sit still rather than the script throwing.
  static String jsNumber(double value) =>
      value.isFinite ? value.toString() : '0';

  /// A clip name as a JavaScript string. Clip names are generated by
  /// `tool/build_stable_ring.py` and are plain identifiers, so there is
  /// nothing to escape — and an apostrophe would break [_call] regardless.
  static String _clip(String name) {
    assert(RegExp(r'^\w+$').hasMatch(name), 'unexpected clip name: $name');
    return '"$name"';
  }
}
