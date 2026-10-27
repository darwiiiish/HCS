import 'stable_rig.dart';

// Where the camera stands, how the yard is lit and how the render is
// developed on the horse selection screen. Every figure here is measured
// against `assets/models/horse_stable_ring.glb`; see the notes on each for
// how, and when to re-derive it.

/// Degrees down from straight overhead a step leaves the camera at. 0 would be
/// a flat plan view of the yard and 90 would be level with the aim point.
///
/// 84° stands the camera about 0.4m above the aim, which is roughly the
/// height of the stall's top rail, looking 6° down: a front-on view of the
/// stall's doors and bars with the horse's head above them and the back wall
/// behind. This is the start the member asked for, framed by hand in the app
/// and measured from a screenshot of it.
///
/// This used to be 60°, looking down into the bay, chosen so no other bay's
/// horse showed in frame. From this low, the bay across the yard stands
/// directly behind the one on the mark, and the near stall and its horse are
/// what hide it. If a horse is ever seen standing in an empty bay, this is the
/// value to raise.
///
/// This is only where a step *leaves* the camera: a drag may carry it anywhere
/// between [_kMinOrbitPhi] and [_kMaxOrbitPhi].
const double _kOrbitPhi = 84;

/// Height the camera aims at, in metres above the ring's origin.
///
/// This is the stall's own vertical centre — its mesh runs from +0.001m to
/// +0.782m — which does two things. The stall lands centred in the frame
/// rather than pressed against the bottom of it, and a hand orbit turns about
/// the middle of the stall instead of swinging it about a point up near the
/// horse's head.
///
/// The yard sits on the outer floor rather than on the origin, so this is not
/// 0: the artist's scene lifted the ground, the ring and the dressing by
/// 0.391m together, which put the stall's floor on y=0 and its centre here.
const double _kAimHeight = 0.391;

/// How far each stall's centre sits from the ring axis, in metres. This is the
/// radius the artist laid the ring out at in Blender, and the camera aims at
/// this point; `tool/build_stable_ring.py` prints it and refuses to build if
/// the stalls are not all on one circle.
const double _kStallRingRadius = 3;

/// Camera distance, as a percentage of model-viewer's own framing distance.
///
/// That distance is `boundingSphereRadius / sin(framedFov / 2)`, and the
/// bounding sphere is measured *from the camera target* out to the farthest
/// vertex. Aimed at a bay, the farthest point is the far edge of `Env_FloorRing`,
/// the outer floor the yard stands on: 3.0m across to the ring's other side
/// plus its 14.0m radius is 17.0m — so the framing distance is 17.0 / sin(15°)
/// = 65.70m. That floor is a disc, so the figure is the same for all six bays.
///
/// It is worth knowing that this is set by a piece of scenery the camera never
/// looks at. The outer floor reaches more than twice as far as the stone walls
/// (6.2m) that bound what is actually on screen, and because model-viewer works
/// its framing distance from the farthest vertex rather than from anything in
/// shot, it nearly doubled this percentage's meaning when the yard was dressed.
/// A prop added far out will do the same again, silently, which is why this is
/// re-derived and not tuned by eye.
///
/// 4.3% of that stands the camera 2.83m out from the bay — closer again than
/// the 3.22m (4.9%) before it, at the member's request for a bigger horse. The
/// stall is 1.21m across, and the stage is taller than it is wide, so it is
/// the *width* that runs out first: below about 4.8% the stall's side walls
/// are cut off at the frame's edges, which is accepted here so the horse fills
/// more of the stage. The sky behind the yard is drawn by Flutter, not the
/// render, so it is not enlarged with it.
///
/// Both figures move with the scene, so this must be re-derived whenever
/// anything in the Blender file changes size or reach — the dressing included:
/// `python tool/frame_camera.py` does it.
const double _kOrbitRadius = 4.3;

/// The closest a pinch may bring the camera to its aim point, in metres.
///
/// model-viewer's own floor is 2.2 × the bounding-sphere radius — ≈37.4m for
/// this scene — and it silently clamps every request to it, so without this
/// override the 3.29m shot above would be answered with a 37.4m one. That is
/// over eleven times too far: a toy ring with the horse a speck in it. See
/// [StableViewer].
///
/// It is also the closest the member may zoom, and they must always see the
/// whole horse, never a part of it. The horse is 0.95m nose to tail and 0.83m
/// tall, standing about the aim point, and the stage's narrower field of view
/// is the horizontal one, about 29°. Seen side-on, which is the worst case, the
/// horse's length needs about 2.2m to fit across the frame; 2.5m leaves a
/// margin round it from every angle the orbit allows.
const double _kMinCameraRadius = 2.5;

/// The farthest a pinch may take the camera from its aim point, in metres.
///
/// model-viewer's own ceiling is 105% of the framing distance — 69m, the whole
/// yard seen from outside — which a single pinch would reach. This keeps the
/// bay the subject: 5m is enough to hold the stall whole from its most awkward
/// angle (4.35m, looking into a back corner) with its neighbours showing at the
/// edges of frame.
const double _kMaxCameraRadius = 5;

/// How far round from straight overhead a hand orbit may carry the camera.
///
/// model-viewer's own limits are 22.5° and 157.5°, and far enough past 90° the
/// camera is under the floor, looking up at its blank underside — from the
/// raised aim point, at about 97°. [_kMaxOrbitPhi] stops well short of that,
/// with the camera about half a metre up; [_kMinOrbitPhi] allows
/// a near plan view of the bay without going fully overhead, where the azimuth
/// stops meaning anything.
const double _kMinOrbitPhi = 25;
const double _kMaxOrbitPhi = 88;

/// How far a drag may turn the camera round the bay either way, in degrees
/// from the front-on start.
///
/// 90° reaches square on to either side of the stall and no further, so the
/// back of the stall — its blank rear wall, with the horse's hindquarters
/// hidden behind it — can never be brought round into view.
const double _kMaxOrbitTheta = 90;

/// How long the ring takes to swing one bay round, easing in and out.
///
/// Long enough to be read as the yard turning rather than as the screen
/// cutting, short enough that holding a chevron down still steps briskly: each
/// tap retargets the swing from wherever the ring has got to, so a run of taps
/// runs the bays past in one continuous turn rather than queueing six of
/// these end to end.
const Duration kRingTurn = Duration(milliseconds: 620);

/// The .glb light re-hung over the bay at the front of the ring.
///
/// It is the artist's sun shaft, which in the .blend is a spot hanging at 9m
/// over the middle of the yard — a shaft falling through empty air between the
/// stalls, which is the one place in a stable yard nothing needs lighting.
/// [StableStage] lifts it out of the turning ring and hangs it over the mark
/// the camera is aimed at instead, on the five figures below. Its colour and
/// its place in the export are still the artist's.
///
/// Public, with [kTurntableNodes], because these two name things inside the
/// .glb: rename a lamp in the .blend and the yard silently loses its key light
/// with nothing to report. test/stable_asset_test.dart is what catches that.
const String kKeyLightNode = 'Env_SunShaft';

/// Which of the model's root nodes turn when you step to another bay, by the
/// name the artist gave them.
///
/// The stalls and the horses standing in them, and nothing else. The yard's
/// floor, its stone walls, its pillars, its wall lanterns and every scrap of
/// its dressing stand still, because they are the building the ring sits in.
///
/// It is worth being clear about why this line is drawn so tightly, because
/// widening it looks harmless and is not. The camera never moves. If the walls
/// turn with the stalls, the camera not moving stops being something anybody
/// can see: a wall sweeping across the frame is the same picture as a camera
/// walking round the yard, and the screen goes back to reading exactly as it
/// did before any of this. What sells a fixed viewpoint is the yard holding
/// still while the ring inside it turns.
///
/// `Env_HayNets` and `Env_Saddles` are on the turning side because they hang
/// on the stalls — they sit inside the stalls' own radius, where every other
/// Env_ prop stands out by the walls. If any stall furniture is seen to stay
/// behind when the ring goes round, its node name belongs in here; if
/// something out by the walls is seen to travel, its name does not.
///
/// Public, with [kKeyLightNode], because it names things inside the .glb:
/// test/stable_asset_test.dart is what keeps it and the asset in step.
const String kTurntableNodes =
    r'^(Stall_\d+|Bay\d+_HorseRoot|Env_HayNets|Env_Saddles)$';

/// How high the key light hangs above the stall on the mark, in metres.
///
/// The stall itself is only 0.78m to the top of its rails and a horse in it
/// reaches a little over 2m, so this is a lamp hanging in the roof space over
/// an open bay rather than a sun: high enough that the light comes down the
/// horse rather than across it, low enough that the pool it throws stays
/// inside one bay.
const double _kKeyLightHeight = 4.2;

/// Height on the stall the key light is aimed at, in metres: its floor, which
/// this yard puts on y=0.
///
/// The lamp hangs directly over the mark, so the beam points straight down
/// whatever this is; it is here because a spot light in three.js is aimed at a
/// place rather than pointed in a direction, and that place has to be under
/// the lamp rather than back at the middle of the yard.
const double _kKeyLightAim = 0;

/// Half-angle of the key light's cone, in degrees.
///
/// At [_kKeyLightHeight] this throws a pool of `4.2 x tan(22°)` = 1.70m radius
/// on the stall floor: wide enough to cover a stall 1.21m across and 1.41m
/// deep with its horse, and short of the 3m to the next stall's centre, so the
/// bays either side stay in their own light.
const double _kKeyLightCone = 22;

/// How soft the edge of that pool is, from 0 for a cut circle to 1 for a cone
/// that fades all the way from its axis. Three quarters leaves the middle of
/// the bay evenly lit, and the edge of the pool fades across most of a metre
/// instead of showing a hard ring on the floor.
const double _kKeyLightPenumbra = 0.75;

/// Key light intensity in candela, which is the unit glTF and three.js both
/// measure a spot in: what reaches the stall is this over the square of
/// [_kKeyLightHeight], so the two move together.
///
/// The artist's shaft was 716cd from 9m, which is 8.8 at the yard floor. From
/// 4.2m it takes 156cd to land the same light on the stall. This is one and a
/// half times that, which is what it takes for the bay on the mark to read as
/// the one picked out rather than merely the one in shot. With the ambient in
/// [_kEnvironmentImage] it puts the stall about two stops above the yard
/// behind it.
///
/// This is the number to reach for if the framed bay looks flat or blown out;
/// nothing else in the yard's lighting is safe to tune for it.
const double _kKeyLightIntensity = 240;

/// How high the face light hangs above the ring's floor, in metres.
///
/// The key light hangs straight over the bay, which is what picks that bay out
/// of the yard — and which lands almost nothing on anything standing up in it.
/// A horse's head and the boards under the stall's front rail both face the
/// camera, so the overhead beam only grazes them and they go to the dark.
/// [StableStage] hangs a second, weaker lamp made from the same light to put
/// them back: in front of the bay, off to one side, and above the height it is
/// aimed at, so the light arrives down the face rather than flat into it.
///
/// This and the three constants below are that lamp's place. Measured from the
/// aim point they put it 2.2m out horizontally and 1.18m up, which is 28° above
/// the aim — high enough to keep a shadow under the jaw and the rail, low
/// enough to reach a horse standing square to the camera down its whole side
/// rather than only along its topline, which is all the overhead key can do.
const double _kFaceLightHeight = 2.48;

/// Height on the stall the face light is aimed at, in metres above the floor.
///
/// Between the two things it is there for, and deliberately nearer the second:
/// the stall's front boards, which run to the top of the rails at 0.78m, and
/// the horse above them, whose barrel and head fill 0.8m to 2m. The boards were
/// the first thing this lamp was pointed at and they read well, so the aim now
/// sits up on the animal — a dark coat needs more light than painted timber to
/// show the same amount of shape. The cone is wide enough to hold both from
/// here; see [_kFaceLightCone].
const double _kFaceLightAim = 1.3;

/// How far in front of the stall on the mark the face light stands, in metres
/// towards the camera.
///
/// The camera sits 3.29m out from the bay, so this leaves the lamp well inside
/// it. Nothing is drawn where a light stands, so there is nothing to see there.
const double _kFaceLightFront = 1.9;

/// How far the face light stands off the camera's axis, in metres; negative is
/// to the left of frame.
///
/// With [_kFaceLightFront] this is 30° round from the camera. Dead in front — 0
/// — is the one value that would not work: a lamp on the camera's own axis lays
/// the same light on everything the camera can see, which is the flattest light
/// there is. The modelling on the face comes from the lamp being off to one
/// side of the eye looking at it. The side is the artist's choice and costs
/// nothing to flip; the yard's own lanterns are symmetrical about the bay.
const double _kFaceLightSide = -1.1;

/// Half-angle of the face light's cone, in degrees.
///
/// The lamp is 2.50m from its aim, so this throws a 1.44m radius about the aim
/// point: from 1.3m it covers the stall front down to the floor and everything
/// up to 2.74m, which is the whole horse including its head, over a stall 1.21m
/// across and 1.41m deep. The next bay's centre is 3m away and well outside the
/// cone, so the bays either side stay dark.
const double _kFaceLightCone = 30;

/// How soft the edge of that cone is, on the same 0-to-1 scale as
/// [_kKeyLightPenumbra].
///
/// Softer than the key, because a fill that drew a visible edge across the
/// stall front or over the horse would read as a second spotlight rather than
/// as light in the yard. This high, only the middle fifth of the cone is at
/// full strength and the rest is a ramp, so the wider cone above costs nothing
/// in hard edges.
const double _kFaceLightPenumbra = 0.8;

/// Face light intensity in candela, the same unit as [_kKeyLightIntensity].
///
/// From 2.50m this lands about 14 lux square on, and about 11 on a horse
/// standing square to the camera for the angle it arrives at, against the key's
/// 13.6 on the stall floor: a third of a stop under the light it is filling.
///
/// That is as far as this one is worth pushing. Past the key it stops being a
/// fill: the near side of the horse goes hot and glossy while its far side is
/// no lighter, which is the shiny plastic look, and it is *not* the way to make
/// a dark coat read. Lifting [_kEnvironmentImage] is, because that raises what
/// reaches the shadow side.
const double _kFaceLightIntensity = 90;

/// The environment model-viewer lights the yard with.
///
/// Blender's world never reaches a .glb — the format cannot express one — so
/// this stands in for it, beside the six lamps the export carries
/// (`tool/export_stable_source.py`). Something has to: model-viewer lights a
/// scene with an image whatever else is in it, and left unset that is a studio
/// rig of its own — bright, white and from every side, which drowns the
/// lanterns and is most of why the yard read flat and cool on the phone next
/// to a render.
///
/// The .blend's world is a Background node at a flat linear
/// (0.05, 0.045, 0.04) and strength 1: a very dim, warm ambient arriving from
/// everywhere. That is not what this uses.
///
/// ### Why this is not the .blend's world
///
/// In Blender that dim world is fine, because EEVEE bounces the lamps' light
/// round the yard and fills the sides of every stall with it. three.js does
/// not bounce light at all: a surface no lamp is pointed at gets the
/// environment and nothing else. At 0.05 that is about six stops under the
/// key, so the side boards, the inside of the stall and the far side of the
/// horse went almost black. They were read as heavy shadows, and they made the
/// stall look like a cut-out under a spotlight rather than a real stable.
///
/// So this environment stands in for the bounce light EEVEE would have added,
/// and it is shaped like one: brightest from overhead (the roof lights, warm
/// neutral, linear about 0.9), mid-bright round the horizon (light off the
/// walls, about 0.55) and warm and dim from below (the straw floor, about
/// 0.25). A flat colour lights every face the same, which looks flat.
/// Brighter from above and dimmer from below gives the rails, boards and horse
/// the top-to-bottom shading that makes them read as solid. It also gives the
/// varnished timber and the coat something real to reflect.
///
/// The shadow side of the stall now sits about two stops under the key.
/// That is still enough for the lamp over the mark to pick out the framed bay,
/// and dark enough to show shape without hiding anything.
///
/// The bytes are a 64x32 equirectangular PNG, made in 8-bit sRGB. That caps it
/// at linear 1.0, which this stays under. If it ever has to go brighter,
/// raise [_kExposure] instead: model-viewer only reads an environment as HDR
/// when its URL ends in `.hdr`, so an inline image cannot be one.
///
/// Inline rather than a file under `assets/`, because the package serves the
/// webview exactly two things — the page and the model — and an asset path
/// here would never be fetched.
const String _kEnvironmentImage =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEAAAAAgCAIAAAAt/+nTAAAAsk'
    'lEQVR42tXCWwfCAAAF4POjIyIiUjEl07KmxqwYS4zInvaQxFKmmqa1zFr3m/Te7zifD793Sh'
    '3fZ0Idn3tMHa/rgToe5z113NIddVySgDpOsU8dx2hNHXHoUUcULKgj9F3q2K5m1LFZTqjDcx'
    '3qmE9t6nDGJnXYlk4do4FKHZbRpo5hT6IOUxOpw+jWqaOvCNShyxXq0KQSdahikTo6jQJ1KL'
    'U8dchCjjpa1Sx1NMsZ6n/GzaHAPcE8NAAAAABJRU5ErkJggg==';

/// Linear gain on the whole render before the tone curve, matching Blender's
/// Color Management > Exposure in EV: 1 is 0 EV, 2 is +1 EV. The .blend sits
/// at 0, so this sits at 1.
///
/// It scales the lamps and the ambient together — model-viewer applies it as
/// three.js's tone-mapping exposure, over the finished frame — so it is not
/// the way to rebalance one against the other. The lamps' wattage lives in the
/// .blend and the ambient is [_kEnvironmentImage].
const double _kExposure = 1;

/// The view transform the linear render is developed through, which has to be
/// the one Blender's Color Management is set to or the same scene comes out a
/// different colour in the two. The .blend is on AgX, model-viewer implements
/// the same curve, so the app's highlights roll off and desaturate the way the
/// render's do instead of clipping.
///
/// model-viewer's own default is `neutral` (the Khronos PBR curve, built for
/// product shots on white), which is what this screen used to get by saying
/// nothing.
///
/// One thing does not carry across: the .blend also sets a Look, `AgX - Medium
/// High Contrast`, a contrast curve laid over the transform that model-viewer
/// has no equivalent for. The app reads a little flatter than the Blender
/// viewport for it, and no setting here closes that gap.
const String _kToneMapping = 'agx';

/// The bounding sphere is re-measured asynchronously whenever the camera
/// target changes, and the radius above is a percentage of a figure derived
/// from it. The viewer is created already aimed at the first bay, but if the
/// first orbit write ever lands while the target is still model-viewer's
/// default (the middle of the yard, giving a smaller sphere of ≈6.4m and so a
/// framing distance of ≈24.7m), 9% would resolve to 2.2m instead of 3.27m.
/// Waiting out the re-measure once makes that impossible. Every later step
/// keeps the same sphere — every bay is equivalent by symmetry — so only this
/// first hand-off needs the stagger.
const Duration kFirstFramingDelay = Duration(milliseconds: 220);

/// The camera's one mark on this yard, and the box a hand orbit is kept in.
const StableCameraRig kStableCamera = StableCameraRig(
  aimHeight: _kAimHeight,
  ringRadius: _kStallRingRadius,
  orbitPhi: _kOrbitPhi,
  orbitRadiusPercent: _kOrbitRadius,
  minRadius: _kMinCameraRadius,
  maxRadius: _kMaxCameraRadius,
  minPhi: _kMinOrbitPhi,
  maxPhi: _kMaxOrbitPhi,
  maxTheta: _kMaxOrbitTheta,
);

/// The lamp over the bay on the mark.
const KeyLightRig kStableKeyLight = KeyLightRig(
  node: kKeyLightNode,
  height: _kKeyLightHeight,
  aimHeight: _kKeyLightAim,
  intensity: _kKeyLightIntensity,
  coneDegrees: _kKeyLightCone,
  penumbra: _kKeyLightPenumbra,
);

/// The fill in front of it, off the camera's axis, that puts the stall's face
/// and the horse's head back on.
const FaceLightRig kStableFaceLight = FaceLightRig(
  height: _kFaceLightHeight,
  aimHeight: _kFaceLightAim,
  frontOffset: _kFaceLightFront,
  sideOffset: _kFaceLightSide,
  intensity: _kFaceLightIntensity,
  coneDegrees: _kFaceLightCone,
  penumbra: _kFaceLightPenumbra,
);

/// How the yard is lit and how that render is developed.
const StableRendering kStableRendering = StableRendering(
  environmentImage: _kEnvironmentImage,
  exposure: _kExposure,
  toneMapping: _kToneMapping,
);
