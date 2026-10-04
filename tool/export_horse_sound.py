"""Mix one of the horse's sounds out of the artist's Blender scene.

Usage:
    blender -b <scene.blend> --python tool/export_horse_sound.py -- assets/audio/horse_greeting.mp3 Greeting_Owner
    blender -b <scene.blend> --python tool/export_horse_sound.py -- assets/audio/horse_nudge.mp3 Nudge
    blender -b <scene.blend> --python tool/export_horse_sound.py -- assets/audio/horse_rear_up.mp3 Rear_Up
    blender -b <scene.blend> --python tool/export_horse_sound.py -- assets/audio/horse_idle.mp3 Idle_Loop

The .blend's timeline carries the sound of each horse action as sound strips
lined up with it, named after the action they belong to (see SOUNDS):

  Greeting_Owner  a neigh at frame 30, a second whinny at 144, and hoof steps
                  whose volume is keyframed into short fades (the scene's
                  SceneAction),
  Nudge           a snort from frame 1,
  Rear_Up         a neigh at frame 6, as the forelegs leave the ground.
  Idle_Loop       hoof steps as the horse shifts its weight and wanders,
                  each keyed to hold and then fall away, between frames 125
                  and 1373 of the minute-long loop.

This renders one action's strips, envelopes included, into one file that
starts on frame 1 of that action, so the app can start it on the same beat as
the clip (see `_greetingSound`, `_nudgeSound` and `_rearUpSound` in
lib/screens/horse_selection_screen.dart).

Strips are picked by name, not by whether they are muted: the artist mutes one
action's strips to preview another's, and which set was last left muted says
nothing about which sound is being exported.

It does not use Blender's own mixdown, which renders silence in a headless
Blender. It mixes with audaspace (`aud`) instead, which is what Blender's
sequencer plays through anyway.

These are the sounds the screen is about, so they are mixed loud:

  * the calls are evened out to the same loudness. The greeting's whinny
    arrives about 6dB hotter than its neigh, and played as authored it clips
    while the first call sounds distant beside it,
  * the whole mix is then normalised to PEAK_DB, as loud as it can go without
    clipping on a phone speaker. The steps keep the balance the artist gave
    them against the calls.

The stable ambience underneath is kept low on the app's side, not here.
"""
import math
import sys

import aud
import bpy
import numpy as np

# Action -> (prefix of its strips on the timeline, the strips that are calls).
SOUNDS = {
    'Greeting_Owner': ('Greeting_', ('Greeting_Neigh', 'Greeting_Neigh2')),
    'Nudge': ('Nudge_', ()),
    'Rear_Up': ('RearUp_', ('RearUp_Neigh',)),
    'Idle_Loop': ('Idle_Steps_', ()),
}

args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
if not args:
    sys.exit('export_horse_sound: pass the output path after --')
OUT = args[0]
ACTION = args[1] if len(args) > 1 else 'Greeting_Owner'
if ACTION not in SOUNDS:
    sys.exit(f'export_horse_sound: no sound is set up for {ACTION}; '
             f'add it to SOUNDS')
PREFIX, CALLS = SOUNDS[ACTION]

RATE = 44100
PEAK_DB = -1.0

# Loudness the calls are matched to, in dB RMS. Every other strip keeps the
# volume it has on the timeline.
CALL_RMS_DB = -12.0

scene = bpy.context.scene
FPS = scene.render.fps / scene.render.fps_base
if ACTION not in bpy.data.actions:
    sys.exit(f'export_horse_sound: no action named {ACTION}')
END = bpy.data.actions[ACTION].frame_range[1]


def samples(sound):
    return np.asarray(sound.data()).ravel()


def envelopes():
    """Keyframed strip volumes on the scene, by strip name."""
    found = {}
    data = scene.animation_data
    if not data or not data.action:
        return found
    for layer in data.action.layers:
        for strip in layer.strips:
            for bag in strip.channelbags:
                for curve in bag.fcurves:
                    if not curve.data_path.endswith('.volume'):
                        continue
                    name = curve.data_path.split('"')[1]
                    found[name] = [tuple(k.co) for k in curve.keyframe_points]
    return found


def enveloped(sound, keys, strip_start):
    """A strip under the envelope its steps are keyed with: rise / hold / fall
    (the greeting's, four keys) or hold / fall (the idle's, three)."""
    if len(keys) == 4:
        (rise, _), (held, level), (fall, _), (gone, _) = keys
        sound = sound.fadein((rise - strip_start) / FPS, (held - rise) / FPS)
    elif len(keys) == 3:
        (_, level), (fall, _), (gone, _) = keys
    else:
        sys.exit(f'export_horse_sound: expected a 3- or 4-key fade, got {keys}')
    return (sound.volume(level)
            .fadeout((fall - strip_start) / FPS, (gone - fall) / FPS))


keyed = envelopes()
mix = None
for strip in sorted(scene.sequence_editor.strips_all,
                    key=lambda s: s.frame_final_start):
    if strip.type != 'SOUND' or not strip.name.startswith(PREFIX):
        continue
    start = strip.frame_final_start
    # Where in the recording the strip starts: its trimmed head, plus the
    # sound offset the idle's steps pick their slice of the file with.
    offset = strip.frame_offset_start / FPS + getattr(strip, 'sound_offset', 0.0)
    length = (strip.frame_final_end - start) / FPS
    sound = (aud.Sound(bpy.path.abspath(strip.sound.filepath))
             .resample(RATE, False).rechannel(2)
             .limit(offset, offset + length))
    if strip.name in CALLS:
        rms = float(np.sqrt(np.mean(samples(sound) ** 2)))
        gain = 10 ** (CALL_RMS_DB / 20) / rms
        sound = sound.volume(gain)
        note = f'call, x{gain:.2f}'
    elif strip.name in keyed:
        sound = enveloped(sound, keyed[strip.name], start)
        note = f'faded to {max(k[1] for k in keyed[strip.name]):.2f}'
    else:
        sound = sound.volume(strip.volume)
        note = f'x{strip.volume:.2f}'
    at = (start - scene.frame_start) / FPS
    print(f'  {strip.name:18} at {at:5.2f}s  {length:4.2f}s  {note}')
    sound = sound.delay(at)
    mix = sound if mix is None else mix.mix(sound)

if mix is None:
    sys.exit(f'export_horse_sound: no {PREFIX}* sound strips on the timeline')
mix = mix.limit(0, (END - scene.frame_start + 1) / FPS)
peak = float(np.max(np.abs(samples(mix))))
mix = mix.volume(10 ** (PEAK_DB / 20) / peak)
mix.write(OUT, RATE, aud.CHANNELS_STEREO, aud.FORMAT_S16,
          aud.CONTAINER_MP3, aud.CODEC_MP3, 160000)
print(f'wrote {OUT}, normalised from {20 * math.log10(peak):+.1f}dB '
      f'to {PEAK_DB:+.1f}dB peak')
