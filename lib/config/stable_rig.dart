/// The shapes of the figures the 3D stable is set up with: where the camera
/// stands, the two lamps over the bay at the front, and how the render is
/// developed. The figures themselves, and why they are what they are, live in
/// `stable_scene.dart`; [StableViewer] only reads them.
library;

/// The camera's one mark, and the box a hand orbit is kept inside.
///
/// The camera is aimed at a point [ringRadius] out along +Z, at [aimHeight],
/// from [orbitPhi] degrees down from overhead at [orbitRadiusPercent] of
/// model-viewer's framing distance. A drag may carry it round to
/// [maxTheta] either side, between [minPhi] and [maxPhi], and a pinch between
/// [minRadius] and [maxRadius] metres.
class StableCameraRig {
  const StableCameraRig({
    required this.aimHeight,
    required this.ringRadius,
    required this.orbitPhi,
    required this.orbitRadiusPercent,
    required this.minRadius,
    required this.maxRadius,
    required this.minPhi,
    required this.maxPhi,
    required this.maxTheta,
  });

  /// Height the camera aims at, in metres above the ring's origin.
  final double aimHeight;

  /// Distance from the ring's axis to a stall's centre, in metres. The camera
  /// aims here, and the key light is hung and aimed here too.
  final double ringRadius;

  /// Degrees down from straight overhead a step leaves the camera at.
  final double orbitPhi;

  /// Camera distance, as a percentage of model-viewer's own framing distance.
  final double orbitRadiusPercent;

  /// The closest and farthest a pinch may take the camera, in metres.
  final double minRadius;
  final double maxRadius;

  /// How far round from straight overhead a hand orbit may carry the camera.
  final double minPhi;
  final double maxPhi;

  /// How far a drag may turn the camera round the bay either way, in degrees.
  final double maxTheta;

  /// model-viewer `min-camera-orbit`: round to either side of the bay but
  /// never behind it, and no nearer than the whole horse still fits.
  String get minOrbit => '-${maxTheta}deg ${minPhi}deg ${minRadius}m';

  /// model-viewer `max-camera-orbit`.
  String get maxOrbit => '${maxTheta}deg ${maxPhi}deg ${maxRadius}m';

  /// model-viewer `camera-target`: the mark the ring turns bays onto.
  String get target => '0m ${aimHeight}m ${ringRadius}m';

  /// model-viewer `camera-orbit`: the framed shot on the mark.
  String get orbit => '0deg ${orbitPhi}deg $orbitRadiusPercent%';
}

/// The .glb light re-hung over the bay at the front of the ring, pointed
/// straight down at it.
class KeyLightRig {
  const KeyLightRig({
    required this.node,
    required this.height,
    required this.aimHeight,
    required this.intensity,
    required this.coneDegrees,
    required this.penumbra,
  });

  /// Name of the .glb light node to re-hang. It keeps the colour and the cone
  /// shape the artist gave it; everything else about it is the five values
  /// below.
  final String node;

  /// How high above the ring's floor the lamp hangs, in metres.
  final double height;

  /// Height on the stall the lamp is aimed at, in metres. Together with
  /// [height] this is the throw the cone is spread over.
  final double aimHeight;

  /// Intensity in candela, which is what glTF and three.js both measure a
  /// spot light in: what lands on the stall falls off as the square of the
  /// throw, so this and [height] move together.
  final double intensity;

  /// Half-angle of the cone, in degrees — the edge of the pool of light, not
  /// its bright middle.
  final double coneDegrees;

  /// How soft the edge of that pool is: 0 is a hard-edged circle, 1 fades the
  /// cone out from its axis.
  final double penumbra;
}

/// The second lamp, cloned from the key and stood in front of the bay, off to
/// one side of the camera, to light what faces it.
class FaceLightRig {
  const FaceLightRig({
    required this.height,
    required this.aimHeight,
    required this.frontOffset,
    required this.sideOffset,
    required this.intensity,
    required this.coneDegrees,
    required this.penumbra,
  });

  /// How high above the ring's floor the lamp hangs, in metres.
  final double height;

  /// Height on the stall the lamp is aimed at, in metres above the ring's
  /// floor. The aim sits on the ring's axis, level with the part of the bay
  /// that has to be read — the horse's head and the boards below it.
  final double aimHeight;

  /// How far in front of the stall the lamp stands, in metres along the
  /// camera's axis; positive is towards the camera.
  final double frontOffset;

  /// How far off that axis it stands, in metres; positive is to the right of
  /// frame.
  ///
  /// Zero is the one value this must not take. A lamp on the camera's own axis
  /// lights every part of the face it can see equally, which is the flattest
  /// possible light: the modelling comes from the lamp being off to one side
  /// of the eye that is looking.
  final double sideOffset;

  /// Intensity in candela, the same unit as [KeyLightRig.intensity].
  final double intensity;

  /// Half-angle of the cone, in degrees.
  final double coneDegrees;

  /// How soft the edge of that cone is, on the same 0–1 scale as
  /// [KeyLightRig.penumbra].
  final double penumbra;
}

/// How the yard is lit as a whole and how that render is developed: nothing
/// in the .glb decides this.
class StableRendering {
  const StableRendering({
    required this.environmentImage,
    required this.exposure,
    required this.toneMapping,
  });

  /// model-viewer `environment-image`: the light the scene is lit by.
  final String environmentImage;

  /// model-viewer `exposure`, a linear multiplier applied before
  /// [toneMapping].
  final double exposure;

  /// model-viewer `tone-mapping`: the curve the linear render is developed
  /// through, one of `agx`, `commerce`, `neutral` or `legacy`.
  final String toneMapping;
}
