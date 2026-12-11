import '../../config/stable_rig.dart';
import '../../theme/stable_look.dart';
import 'stable_stage.dart';

/// The most device pixels per CSS pixel the yard is rendered at on a phone.
///
/// model-viewer renders at the full `window.devicePixelRatio` — 3.5 on the
/// phones this is tested on — and only drops resolution once a frame takes
/// over 60ms, by which point the screen is already visibly stuttering. At
/// 3.5 that is ~1.45M pixels a frame, every one shaded against the yard's
/// seven live lamps, for as long as a horse is moving: measured on device it
/// held the render at ~30fps and starved the rest of the app, which is
/// the lag every animation brought with it. At 2 it is a third of that, and
/// on a stage this size the difference in sharpness is hard to see.
const double kMaxStagePixelDensity = 2;

/// What the package's datasource sends every script through. On the web
/// the package's own injected script defines it; on the phone this does,
/// in place of the package's obfuscated one, which also wired the page to
/// a Flutter side this project no longer uses (see [StablePage]).
const String kCustomEvaluateJs = '''
function customEvaluate(code) { eval(code); }
function customEvaluateWithResult(code) { return eval(code); }''';

/// Caps what model-viewer reads as the device pixel ratio; see
/// [kMaxStagePixelDensity]. model-viewer reads it every time it sizes the
/// canvas, so this only has to be in place before the element first renders,
/// which it is: the module is deferred and this script is inline.
///
/// Phone only. On the web this page is the Flutter app's own, and lying to
/// it about the pixel ratio would blur the whole app, not just the yard.
String _pixelDensityCapJs(bool capPixelDensity) {
  if (!capPixelDensity) return '';
  return '''
(function () {
  var real = window.devicePixelRatio || 1;
  if (real <= $kMaxStagePixelDensity) return;
  Object.defineProperty(window, "devicePixelRatio", {
    configurable: true,
    get: function () { return $kMaxStagePixelDensity; }
  });
})();''';
}

/// How often the yard is redrawn while nothing in it is moving fast: the
/// horse shifting its weight needs no more than the 30 frames a second it was
/// animated at, and a phone's screen asks for 60, 90 or 120. Drawn at the
/// screen's rate it kept the phone's CPU and GPU near full for as long as the
/// yard was on screen (measured on device: ~90% of a core in the app and
/// ~40% in the WebView, against ~40% and ~15% for a screen without it).
const int kStageIdleFps = 30;

/// How often it is redrawn while something moves fast: the ring turning, the
/// light fading, a finger on the stage and the camera settling after it.
const int kStageActiveFps = 60;

/// Caps how often the page redraws; see [kStageIdleFps]. model-viewer, and the
/// ring and light animations below, ask the browser for a frame with
/// `requestAnimationFrame`, so this answers those requests no faster than the
/// rate that suits what is happening: [kStageIdleFps], or [kStageActiveFps]
/// for as long as `__stageBoost` says something is moving. Every callback
/// asking in the same frame gets the same answer, and nothing is run twice or
/// out of order, only later.
///
/// Phone only, as the resolution cap is: on the web this page is the Flutter
/// app's own.
String _frameCapJs(bool capFrameRate) {
  if (!capFrameRate) {
    return '''
window.__stageBoost = function () {};
window.__stageBoostTo = function () {};''';
  }
  return '''
(function () {
  var raf = window.requestAnimationFrame.bind(window);
  var caf = window.cancelAnimationFrame.bind(window);
  var IDLE_GAP = 1000 / $kStageIdleFps - 3;
  var ACTIVE_GAP = 1000 / $kStageActiveFps - 3;
  var busyUntil = 0, last = -1e9, decidedAt = -1, decided = true;
  var next = 1, live = {};
  // Full rate for [ms] more, or until then if that is later.
  window.__stageBoost = function (ms) {
    busyUntil = Math.max(busyUntil, performance.now() + ms);
  };
  // Full rate until [ms] from now, sooner than before if need be.
  window.__stageBoostTo = function (ms) {
    busyUntil = performance.now() + ms;
  };
  function allowed(t) {
    if (t === decidedAt) return decided;
    decidedAt = t;
    var gap = performance.now() < busyUntil ? ACTIVE_GAP : IDLE_GAP;
    decided = t - last >= gap;
    if (decided) last = t;
    return decided;
  }
  window.requestAnimationFrame = function (callback) {
    var id = next++;
    function step(t) {
      if (allowed(t)) {
        delete live[id];
        callback(t);
      } else {
        live[id] = raf(step);
      }
    }
    live[id] = raf(step);
    return id;
  };
  window.cancelAnimationFrame = function (id) {
    if (live[id] !== undefined) {
      caf(live[id]);
      delete live[id];
    }
  };
})();''';
}

/// The script that runs beside the model-viewer element [viewerId]: the
/// `tone-mapping` attribute, and the stage the screen turns the ring with.
///
/// [ModelViewer] has a parameter for every lighting attribute but
/// `tone-mapping`, so there is no way to pass that one through the widget.
/// The package does give us [ModelViewer.relatedJs], whose contents it
/// writes into a `<script>` straight after the element, so it is set here
/// instead. Doing it from script is not a race: this runs before the
/// `<model-viewer>` custom element upgrades, and an element reads the
/// attributes already on it when it does.
///
/// The rest is the ring and the key light; [StableStage] says why they are
/// here rather than in Dart, and what the fallback at the bottom costs. It
/// hangs off the element rather than off `window`, so that two stages on one
/// page address their own scene.
///
/// With [tapsFromApp] the page does not report taps on a horse itself: the
/// app tells taps apart and asks `__hcsHorseAt` which horse is under one.
/// StableViewer says why the iPhone does that.
String stableStageScript({
  required String viewerId,
  required bool capPixelDensity,
  required bool capFrameRate,
  required StableCameraRig camera,
  required String turntablePattern,
  required KeyLightRig keyLight,
  required FaceLightRig faceLight,
  required StableRendering rendering,
  required StableLook look,
  bool tapsFromApp = false,
}) {
  return '''
${_frameCapJs(capFrameRate)}
${_pixelDensityCapJs(capPixelDensity)}
(function () {
  var el = document.getElementById("$viewerId");
  if (!el) return;
  el.setAttribute("tone-mapping", "${rendering.toneMapping}");

  var TURNTABLE = /$turntablePattern/;
  var RING = ${camera.ringRadius};
  var KEY = "${keyLight.node}";
  var KEY_HEIGHT = ${keyLight.height};
  var KEY_AIM = ${keyLight.aimHeight};
  var KEY_INTENSITY = ${keyLight.intensity};
  var KEY_CONE = ${keyLight.coneDegrees};
  var KEY_PENUMBRA = ${keyLight.penumbra};
  var FACE_HEIGHT = ${faceLight.height};
  var FACE_AIM = ${faceLight.aimHeight};
  var FACE_FRONT = ${faceLight.frontOffset};
  var FACE_SIDE = ${faceLight.sideOffset};
  var FACE_INTENSITY = ${faceLight.intensity};
  var FACE_CONE = ${faceLight.coneDegrees};
  var FACE_PENUMBRA = ${faceLight.penumbra};
  var GIVE_UP_AFTER = 20;
  var BASE_EXPOSURE = ${rendering.exposure};

  // The time of day: how much of the lamps' built strength is left, and the
  // scale on exposure and on the ambient. 1, 1, 1 is the yard at night.
  var stage = {
    turn: 0, scene: null, parts: null, frame: 0, tries: 0,
    horses: null, front: 0, shown: [], coats: {}, materials: null,
    mood: {
      lamp: ${StableStage.jsNumber(look.lampLevel)},
      exposure: ${StableStage.jsNumber(look.exposureScale)},
      env: ${StableStage.jsNumber(look.environmentIntensity)}
    },
    moodFrame: 0
  };
  el.hcsStage = stage;
  // Read at upgrade like tone-mapping: the first frame is already the right
  // time of day, and needs no glide in from the wrong one.
  el.setAttribute("environment-intensity", String(stage.mood.env));
  el.setAttribute("exposure", String(BASE_EXPOSURE * stage.mood.exposure));

  // model-viewer keys its three.js scene onto the element with a private
  // symbol. Minification keeps symbol descriptions, but not every engine
  // implements the description getter, so fall back to the string form.
  function sceneOf(node) {
    var symbols = Object.getOwnPropertySymbols(node);
    for (var i = 0; i < symbols.length; i++) {
      var symbol = symbols[i];
      if (symbol.description === "scene" || String(symbol) === "Symbol(scene)") {
        return node[symbol];
      }
    }
    return null;
  }

  // The glTF loader names an object after the mesh or the light it carries,
  // not after the node, and where the .blend gave both the same name it breaks
  // the tie by appending a number: Stall_2 arrives as Stall_2_1. The authored
  // node name survives on userData, so that is what is matched on, with the
  // object name as a fallback in case a loader stops carrying it.
  function nameOf(object) {
    return (object.userData && object.userData.name) || object.name || "";
  }

  // The stalls and their horses, with the place each one stands at rest. The
  // turn is applied to these from rest every time rather than accumulated, so
  // a tween cut off half way and restarted cannot drift.
  function turntableOf(model) {
    var parts = [];
    for (var i = 0; i < model.children.length; i++) {
      var node = model.children[i];
      if (!TURNTABLE.test(nameOf(node))) continue;
      parts.push({
        node: node,
        x: node.position.x,
        z: node.position.z,
        q: node.quaternion.clone()
      });
    }
    return parts.length ? parts : null;
  }

  // The horses among the turning parts, by bay, each with the meshes it is
  // drawn with. See show().
  var HORSE = /^Bay(\\d+)_HorseRoot\$/;

  function horsesOf(parts) {
    var horses = [];
    for (var i = 0; i < parts.length; i++) {
      var match = HORSE.exec(nameOf(parts[i].node));
      if (!match) continue;
      var meshes = [];
      parts[i].node.traverse(function (object) {
        if (object.isMesh) meshes.push(object);
      });
      horses.push({bay: Number(match[1]), node: parts[i].node, meshes: meshes});
    }
    return horses;
  }

  // Keeps the horses of [bays] in the yard and takes every other one out.
  // Hiding the root is what stops one being skinned and drawn. It does not
  // stop it being hit: three.js raycasts invisible objects, and model-viewer
  // only drops a hit whose own mesh is hidden, not one under a hidden parent.
  // Taking the meshes off layer 0, the only layer the raycaster tests, is
  // what lets a tap's ray pass through an empty bay.
  function show(bays) {
    stage.shown = bays;
    if (!stage.horses) return;
    for (var i = 0; i < stage.horses.length; i++) {
      var horse = stage.horses[i];
      var on = bays.indexOf(horse.bay) >= 0;
      horse.node.visible = on;
      for (var j = 0; j < horse.meshes.length; j++) {
        if (on) {
          horse.meshes[j].layers.enable(0);
        } else {
          horse.meshes[j].layers.disable(0);
        }
      }
    }
    if (stage.scene.queueRender) stage.scene.queueRender();
  }

  // The coats the model was built with, by material name: one per horse as
  // the artist dressed them. The horses share one mesh, so every coat's
  // texture fits every horse, and any bay can wear any of them.
  function materialsOf(horses) {
    var materials = {};
    for (var i = 0; i < horses.length; i++) {
      for (var j = 0; j < horses[i].meshes.length; j++) {
        var material = horses[i].meshes[j].material;
        if (material && !Array.isArray(material) && material.name) {
          materials[material.name] = material;
        }
      }
    }
    return materials;
  }

  // Puts the coat asked for on the horse of [bay], if both exist yet.
  function wear(bay) {
    if (!stage.horses || !stage.materials) return;
    var material = stage.materials[stage.coats[bay]];
    if (!material) return;
    for (var i = 0; i < stage.horses.length; i++) {
      var horse = stage.horses[i];
      if (horse.bay !== bay) continue;
      for (var j = 0; j < horse.meshes.length; j++) {
        horse.meshes[j].material = material;
      }
    }
  }

  stage.dress = function (bay, name) {
    stage.coats[bay] = name;
    wear(bay);
    if (stage.scene && stage.scene.queueRender) stage.scene.queueRender();
  };

  // Hangs the key light over the mark at the front of the ring and points it
  // straight down at the stall standing there. Squaring the light up first is
  // what lets the aim be a plain drop below it: the glTF export leaves every
  // root tipped on its side by the Z-up to Y-up conversion, and a spot light
  // is aimed at wherever its target object has ended up.
  function rig(model) {
    var key = null;
    model.traverse(function (object) {
      if (object.isLight && nameOf(object) === KEY) key = object;
    });
    if (!key) return;
    key.quaternion.set(0, 0, 0, 1);
    key.position.set(0, KEY_HEIGHT, RING);
    key.intensity = KEY_INTENSITY;
    if (key.isSpotLight) {
      key.angle = KEY_CONE * Math.PI / 180;
      key.penumbra = KEY_PENUMBRA;
      if (key.target) key.target.position.set(0, KEY_AIM - KEY_HEIGHT, 0);
    }
    face(key, model);
  }

  // Stands a second lamp in front of the bay and off to one side of the
  // camera, aimed back and up-down at the stall face. The key hangs overhead
  // and so lands almost nothing on anything vertical: it is what picks the bay
  // out of the yard, and it leaves the horse's head and the boards under the
  // rail to the wall lanterns. This is the lamp that turns those back towards
  // the camera. See StableViewer.faceLightSideOffset for why it is off-axis.
  //
  // It is made from the key rather than built, so it keeps the colour and the
  // falloff the artist gave the yard's own light, and so it needs nothing in
  // the .glb that is not already there.
  function face(key, model) {
    // Not recursive: the key already carries its aim object as a child, and a
    // deep clone would copy that in as a second child the light never uses.
    var lamp = key.clone(false);
    lamp.name = KEY + "_Face";
    lamp.userData = {name: lamp.name};
    lamp.position.set(FACE_SIDE, FACE_HEIGHT, RING + FACE_FRONT);
    lamp.quaternion.set(0, 0, 0, 1);
    lamp.intensity = FACE_INTENSITY;
    // A fill that drew its own shadows would put a second set of bars across
    // the stall floor, crossing the key's.
    lamp.castShadow = false;
    if (lamp.isSpotLight) {
      lamp.angle = FACE_CONE * Math.PI / 180;
      lamp.penumbra = FACE_PENUMBRA;
      // three.js aims a spot at a place, and only keeps that place up to date
      // while it is in the scene graph — so the aim hangs under the lamp, at
      // the offset from it back to the mark. Older three.js versions share the
      // source light's aim object on a clone instead of making a new one,
      // which would drag the key round with this lamp.
      if (!lamp.target || lamp.target === key.target) {
        lamp.target = key.target.clone();
      }
      lamp.target.position.set(-FACE_SIDE, FACE_AIM - FACE_HEIGHT, -FACE_FRONT);
      if (lamp.target.parent !== lamp) lamp.add(lamp.target);
    }
    // Beside the key, so the two stand in the same space the ring is measured
    // in, and so the fill is no more part of the turntable than the key is.
    (key.parent || model).add(lamp);
  }

  // Puts a time of day on the yard. Exposure and the ambient are model-viewer
  // properties and can be written any time. The lamps and the glow of their
  // bulbs are scaled from the strength they were built at, remembered on first
  // sight, so any level can be reached from any other and level 1 is exactly
  // what the model and rig() made.
  function lamps(model, level) {
    model.traverse(function (object) {
      if (object.isLight) {
        if (object.userData.hcsBase === undefined) {
          object.userData.hcsBase = object.intensity;
        }
        object.intensity = object.userData.hcsBase * level;
      }
      if (!object.isMesh || !object.material) return;
      var materials = Array.isArray(object.material)
        ? object.material
        : [object.material];
      for (var i = 0; i < materials.length; i++) {
        var m = materials[i];
        if (!m.emissive || m.emissive.r + m.emissive.g + m.emissive.b === 0) {
          continue;
        }
        if (m.userData.hcsGlow === undefined) {
          m.userData.hcsGlow = m.emissiveIntensity;
        }
        m.emissiveIntensity = m.userData.hcsGlow * level;
      }
    });
  }

  function paint(mood) {
    el.exposure = BASE_EXPOSURE * mood.exposure;
    el.environmentIntensity = mood.env;
    if (stage.scene && stage.scene.model) {
      lamps(stage.scene.model, mood.lamp);
      if (stage.scene.queueRender) stage.scene.queueRender();
    }
  }

  stage.setMood = function (lamp, exposure, env, ms) {
    if (stage.moodFrame) {
      cancelAnimationFrame(stage.moodFrame);
      stage.moodFrame = 0;
    }
    var from = stage.mood;
    var to = {lamp: lamp, exposure: exposure, env: env};
    if (!(ms > 0)) {
      stage.mood = to;
      paint(to);
      return;
    }
    window.__stageBoost(ms + 300);
    var started = 0;
    var step = function (now) {
      if (!started) started = now;
      var t = Math.min(1, (now - started) / ms);
      var eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(2 - 2 * t, 2) / 2;
      stage.mood = {
        lamp: from.lamp + (to.lamp - from.lamp) * eased,
        exposure: from.exposure + (to.exposure - from.exposure) * eased,
        env: from.env + (to.env - from.env) * eased
      };
      paint(stage.mood);
      stage.moodFrame = t < 1 ? requestAnimationFrame(step) : 0;
    };
    stage.moodFrame = requestAnimationFrame(step);
  };

  stage.attach = function () {
    if (stage.parts) return true;
    var scene = sceneOf(el);
    if (!scene || !scene.model) return false;
    var parts = turntableOf(scene.model);
    if (!parts) return false;
    stage.scene = scene;
    stage.parts = parts;
    stage.horses = horsesOf(parts);
    stage.materials = materialsOf(stage.horses);
    // Coats asked for before the scene was in reach.
    for (var bay in stage.coats) wear(Number(bay));
    // Undo anything the fallback below did before the scene came within
    // reach, so the yard is not turned twice over.
    el.orientation = "0deg 0deg 0deg";
    // Reached from the load event before the screen has said which bay is in
    // front, this leaves every horse in; ready() thins them out.
    if (stage.front) show([stage.front]);
    rig(scene.model);
    // Only now do the lamps exist as they will be lit, so only now can they be
    // scaled to the time of day.
    paint(stage.mood);
    return true;
  };

  stage.seat = function (degrees) {
    stage.turn = degrees;
    if (!stage.parts) {
      // Nothing to reach into: the attribute turns the model as one piece,
      // scenery included. See StableStage for what that costs.
      el.orientation = "0deg 0deg " + degrees + "deg";
      return;
    }
    var radians = degrees * Math.PI / 180;
    var c = Math.cos(radians);
    var s = Math.sin(radians);
    var hc = Math.cos(radians / 2);
    var hs = Math.sin(radians / 2);
    for (var i = 0; i < stage.parts.length; i++) {
      var part = stage.parts[i];
      var q = part.q;
      part.node.position.x = c * part.x + s * part.z;
      part.node.position.z = c * part.z - s * part.x;
      // The same turn about the ring axis, composed onto the rotation the node
      // was authored with: the quaternion (0, sin(r/2), 0, cos(r/2)) times q.
      part.node.quaternion.set(
        hc * q.x + hs * q.z,
        hc * q.y + hs * q.w,
        hc * q.z - hs * q.x,
        hc * q.w - hs * q.y
      );
    }
    if (stage.scene.queueRender) stage.scene.queueRender();
  };

  stage.ready = function (degrees, bay) {
    stage.turn = degrees;
    stage.front = bay;
    if (stage.attach() || stage.tries++ >= GIVE_UP_AFTER) {
      show([bay]);
      stage.seat(degrees);
      return;
    }
    setTimeout(function () { stage.ready(degrees, bay); }, 50);
  };

  // The horse being turned to comes in as the turn starts and the ones being
  // turned away from go as it ends, so no bay in frame is seen to empty. A
  // turn cut off by the next keeps what it had shown; every bay a run of
  // steps passes over was the target of one of them, so it has its horse
  // while it goes by.
  stage.spin = function (degrees, ms, bay) {
    if (stage.frame) {
      cancelAnimationFrame(stage.frame);
      stage.frame = 0;
    }
    var from = stage.turn;
    stage.front = bay;
    if (!stage.attach() || !(ms > 0) || Math.abs(degrees - from) < 0.001) {
      show([bay]);
      stage.seat(degrees);
      return;
    }
    show(stage.shown.concat([bay]));
    window.__stageBoost(ms + 300);
    var started = 0;
    var step = function (now) {
      if (!started) started = now;
      var t = Math.min(1, (now - started) / ms);
      var eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(2 - 2 * t, 3) / 2;
      stage.seat(from + (degrees - from) * eased);
      if (t >= 1) show([bay]);
      stage.frame = t < 1 ? requestAnimationFrame(step) : 0;
    };
    stage.frame = requestAnimationFrame(step);
  };

  // The horse's clips. model-viewer plays one at a time; this runs [clip],
  // once if something is to follow it and on a loop if not, and on the
  // "finished" event hands over to what follows. Every call takes a new act
  // number, so a hand-over or a deferred start belonging to an act that has
  // since been replaced does nothing.
  //
  // Pausing before the name changes is what makes the clip start from its
  // first frame: a paused element stops every action outright as the new
  // name arrives, rather than crossfading from the old one mid-stride. The
  // currentTime write covers the one case that does not reach, the name not
  // having changed at all.
  //
  // The idle is the one clip that loops, and it has hoof steps of its own
  // that the app plays alongside it. So that they cannot drift off the
  // horse's feet over a long look, the page says when the idle starts and
  // each time it comes back round to its first frame, and the app starts the
  // sound over from the top every time (see IDLE_WATCH_MS).
  stage.act = 0;
  stage.then = null;
  stage.idleWatch = 0;

  // Tells the app something: through the webview's handler on the phone,
  // and through a function hung on the page on the web.
  function send(handler, value) {
    var bridge = window.flutter_inappwebview;
    if (bridge && bridge.callHandler) {
      bridge.callHandler(handler, value);
      return;
    }
    var listener = window[handler + "_$viewerId"];
    if (typeof listener === "function") listener(value);
  }
  stage.perform = function (clip, then) {
    var act = ++stage.act;
    stage.then = then || null;
    stopIdleWatch();
    el.pause();
    el.animationName = clip;
    el.updateComplete.then(function () {
      if (act !== stage.act) return;
      el.play({repetitions: stage.then ? 1 : Infinity});
      el.currentTime = 0;
    });
  };
  stage.rest = function () {
    stage.act++;
    stage.then = null;
    stopIdleWatch();
    el.pause();
  };
  el.addEventListener("finished", function () {
    var next = stage.then;
    if (!next) return;
    stage.then = null;
    // Not paused first: this one crossfades out of the greeting's last pose.
    el.animationName = next;
    el.play();
    watchIdle(next);
  });

  // How often the looping idle's clock is read to catch it wrapping round.
  // The idle's steps sit well clear of both of its ends, so a restart this
  // late is never heard.
  var IDLE_WATCH_MS = 200;
  var BAY_CLIP = /Bay(\\d+)\$/;

  function stopIdleWatch() {
    if (stage.idleWatch) clearInterval(stage.idleWatch);
    stage.idleWatch = 0;
  }

  function watchIdle(clip) {
    stopIdleWatch();
    var match = BAY_CLIP.exec(clip);
    if (!match) return;
    var bay = Number(match[1]);
    var act = stage.act;
    var last = 0;
    send("hcsIdleLoop", bay);
    stage.idleWatch = setInterval(function () {
      if (act !== stage.act) {
        stopIdleWatch();
        return;
      }
      var now = el.currentTime;
      if (now + 0.5 < last) send("hcsIdleLoop", bay);
      last = now;
    }, IDLE_WATCH_MS);
  }

  // Taps on a horse. model-viewer only answers a tap by moving the camera
  // (turned off with disable-tap), so a tap is told apart from an orbit here:
  // one finger, down and up within TAP_SLOP pixels and TAP_MS. It is then
  // aimed through the camera with model-viewer's own raycast, and counts only
  // if the first thing that line meets belongs to a horse — the stall door
  // standing in front of its chest, the floor and the sky around it do not.
  //
  // Listened for on the window in the capture phase, so model-viewer's camera
  // controls cannot swallow the event first. It has to have passed through
  // the element itself: on the web the page is the app's, and a tap on a
  // Flutter widget drawn over the viewer must not count.
  var TAP_SLOP = 10;
  var TAP_MS = 450;
  var press = null;
  var fingers = 0;

  function over(event) {
    return !!event.composedPath && event.composedPath().indexOf(el) >= 0;
  }

  // three.js tests a ray against a skinned mesh's bounding sphere before its
  // triangles, and measures that sphere once. A horse that has since stepped
  // up to the door has its head outside the sphere it was measured in, and a
  // tap on the head would miss; so the horses are re-measured, as they now
  // stand, before each tap is aimed.
  //
  // Measuring a skinned mesh runs every one of its ~68k vertices through its
  // bones in script, on the thread that draws the yard, so it is kept to the
  // horses in it — one, or two mid-turn — which are the only ones the ray
  // can meet. The bounding box is left unmeasured: it is only a second,
  // tighter early-out after the sphere, and would cost a second pass.
  function remeasureHorses() {
    for (var i = 0; i < stage.horses.length; i++) {
      var horse = stage.horses[i];
      if (!horse.node.visible) continue;
      for (var j = 0; j < horse.meshes.length; j++) {
        var mesh = horse.meshes[j];
        if (mesh.isSkinnedMesh && mesh.computeBoundingSphere) {
          mesh.computeBoundingSphere();
        }
      }
    }
  }

  // The 1-based bay of the horse under a point on the page, or 0.
  function horseAt(x, y) {
    var scene = stage.scene;
    if (!stage.parts || !scene.hitFromPoint || !scene.getNDC) return 0;
    remeasureHorses();
    var hit = scene.hitFromPoint(scene.getNDC(x, y));
    for (var object = hit && hit.object; object; object = object.parent) {
      var match = HORSE.exec(nameOf(object));
      if (match) return Number(match[1]);
    }
    return 0;
  }

  function report(bay) {
    send("hcsHorseTap", bay);
  }

  // For the app, when it tells taps apart itself: the bay of the horse at a
  // point on the page, or 0.
  window.__hcsHorseAt = horseAt;

  // A finger on the stage orbits or zooms the camera, which wants the full
  // rate while it is down and while the camera settles after it lifts.
  window.addEventListener("pointerdown", function (event) {
    window.__stageBoost(60000);
    fingers++;
    press = fingers === 1 && event.isPrimary && over(event)
      ? {id: event.pointerId, x: event.clientX, y: event.clientY,
         at: Date.now()}
      : null;
  }, true);
  window.addEventListener("pointerup", function (event) {
    if (fingers <= 1) window.__stageBoostTo(1200);
    fingers = Math.max(0, fingers - 1);
    var down = press;
    press = null;
    if (${tapsFromApp ? 'true' : 'false'} || !down || down.id !== event.pointerId) {
      return;
    }
    if (Date.now() - down.at > TAP_MS) return;
    if (Math.abs(event.clientX - down.x) > TAP_SLOP ||
        Math.abs(event.clientY - down.y) > TAP_SLOP) return;
    var bay = horseAt(event.clientX, event.clientY);
    if (bay) report(bay);
  }, true);
  window.addEventListener("pointercancel", function () {
    if (fingers <= 1) window.__stageBoostTo(1200);
    fingers = Math.max(0, fingers - 1);
    press = null;
  }, true);

  el.addEventListener("load", function () { stage.attach(); });

  // How the model is getting on, for StablePage on the phone, with the
  // payloads the package's own viewer sent. On the web the package listens
  // for these itself, and nothing is hung on the page to receive them.
  el.addEventListener("progress", function (event) {
    send("onProgressChannel", event.detail ? event.detail.totalProgress : 0);
  });
  el.addEventListener("load", function (event) {
    send("onLoadChannel", (event.detail && event.detail.url) || "/model");
  });
  el.addEventListener("error", function (event) {
    var cause = event.detail && event.detail.sourceError;
    send("onErrorChannel", cause && cause.message ? cause.message : "{}");
  });
})();
''';
}
