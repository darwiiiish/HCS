"""Render the stall-camera stills the horse dashboard shows, out of the .blend.

Usage:
    blender -b <scene.blend> --python tool/render_stall_cameras.py -- assets/images/stalls

Until the stable's real cameras are wired to the app, the dashboard's live feed
and its clip thumbnails are stills of the horse's own bay, rendered here from
the same scene the stable ring GLB is built from. Two per bay:

  bay<n>_live.jpg  CAM 01, on the post beside the stall door, looking in at the
                   horse's head over the front rail. The dashboard's live feed.
  bay<n>_clip.jpg  High on the front corner post, looking down into the bay,
                   at a later point in the idle so the horse is not in the same
                   pose. Behind every clip card in the vitality sheets.

Bay n (1-based, the plate number) is the stall at -90 + 60(n-1) degrees round
the ring in Blender's top view, which is the same stall tool/build_stable_ring.py
names bay n: bay 1 is the stall straight down -Y, dead ahead of the app's camera.

The yard's walls stand at about 6.2m, so a camera standing much more than 3m
out from a stall is inside the stone. That is why the live shot stands close
with a longer lens rather than further back.

The .blend's own lighting is a night yard. Two area lamps are hung over and in
front of the bay being shot and the world is lifted, so every still reads as a
clearly lit stall rather than a dim one. The haze and god-ray meshes are
hidden: they stand for EEVEE effects that fog a close shot, and the GLB build
drops them for the same reason.
"""
import math
import sys

import bpy
from mathutils import Vector

out_dir = sys.argv[sys.argv.index('--') + 1]

WIDTH, HEIGHT = 1280, 640
SAMPLES = 32
RING_RADIUS = 3.0
AIM_HEIGHT = 0.55

LIVE_PHI = 76          # degrees down from vertical
LIVE_DISTANCE = 2.5
LIVE_LENS = 38
LIVE_FRAME = 1

CLIP_PHI = 56
CLIP_DISTANCE = 2.1
CLIP_LENS = 26
CLIP_FRAME = 720

scene = bpy.context.scene
for name in ('Env_Haze', 'Env_GodRay_Mesh'):
    obj = bpy.data.objects.get(name)
    if obj:
        obj.hide_render = True

# Every horse on its idle, so no bay is caught mid rear-up.
idle = bpy.data.actions.get('Idle_Loop')
slot_from = bpy.data.objects.get('HorseArmature_Bay')
for obj in bpy.data.objects:
    if obj.type != 'ARMATURE' or not obj.animation_data or not idle:
        continue
    obj.animation_data.action = idle
    if slot_from and hasattr(obj.animation_data, 'action_slot'):
        obj.animation_data.action_slot = slot_from.animation_data.action_slot

scene.render.engine = 'BLENDER_EEVEE'
scene.eevee.taa_render_samples = SAMPLES
scene.render.resolution_x, scene.render.resolution_y = WIDTH, HEIGHT
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'JPEG'
scene.render.image_settings.quality = 80
if scene.world and scene.world.node_tree:
    background = scene.world.node_tree.nodes.get('Background')
    if background:
        background.inputs[1].default_value = 6.0

camera_data = bpy.data.cameras.new('StallCamera')
camera = bpy.data.objects.new('StallCamera', camera_data)
scene.collection.objects.link(camera)
scene.camera = camera


def area_lamp(name, size, energy, colour):
    data = bpy.data.lights.new(name, 'AREA')
    data.size, data.energy, data.color = size, energy, colour
    lamp = bpy.data.objects.new(name, data)
    scene.collection.objects.link(lamp)
    return lamp


key = area_lamp('StallCamera_Key', 2.2, 260, (1.0, 0.93, 0.82))
fill = area_lamp('StallCamera_Fill', 2.5, 220, (1.0, 0.95, 0.88))


def look_at(obj, target):
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat(
        '-Z', 'Y').to_euler()


def render(path, frame):
    scene.frame_set(frame)
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print('wrote', path)


for bay in range(6):
    angle = math.radians(-90 + 60 * bay)
    out = Vector((math.cos(angle), math.sin(angle), 0))
    side = Vector((-out.y, out.x, 0))
    centre = out * RING_RADIUS + Vector((0, 0, AIM_HEIGHT))

    key.location = out * RING_RADIUS + Vector((0, 0, 3.4))
    look_at(key, out * RING_RADIUS)
    fill.location = centre + out * 2.4 - side + Vector((0, 0, 1.4))
    look_at(fill, centre + Vector((0, 0, 0.5)))

    phi = math.radians(LIVE_PHI)
    camera.location = (centre + out * (LIVE_DISTANCE * math.sin(phi))
                       + Vector((0, 0, LIVE_DISTANCE * math.cos(phi)))
                       + side * 0.35)
    look_at(camera, centre)
    camera_data.lens = LIVE_LENS
    render(f'{out_dir}/bay{bay + 1}_live.jpg', LIVE_FRAME)

    phi = math.radians(CLIP_PHI)
    camera.location = (centre + out * (CLIP_DISTANCE * math.sin(phi))
                       + Vector((0, 0, CLIP_DISTANCE * math.cos(phi)))
                       + side * 1.05)
    look_at(camera, centre - Vector((0, 0, 0.1)))
    camera_data.lens = CLIP_LENS
    render(f'{out_dir}/bay{bay + 1}_clip.jpg', CLIP_FRAME)
