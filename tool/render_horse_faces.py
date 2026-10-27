"""Render a portrait of each coat's horse, for its notifications, out of the .blend.

Usage:
    blender -b <scene.blend> --python tool/render_horse_faces.py -- <out dir>

When a horse writes to its owner (a vital at 100%, its report ready), its face
sits beside the notification: the phone shows it from the API when the app is
closed (backend/assets/faces), and the app from its own copy when it is open
(assets/images/faces). Every horse in the app is the ring's horse in its coat,
so there is one face per coat, <coat>.jpg by the API's coatPreset name, each
taken from the bay whose horse the artist built in that coat (HorseCoat.homeBay).

The camera stands a little to one side in front of the head, at eye height,
and looks at the middle of the face, with the background thrown out of focus.
Two area lamps light the face, as tool/render_stall_cameras.py lights a stall.
The notification shows the portrait small, sometimes cut to a circle, so the
face fills the middle of a square frame.
"""
import math
import sys

import bpy
from mathutils import Vector

out_dir = sys.argv[sys.argv.index('--') + 1]

SIZE = 512
SAMPLES = 48
FRAME = 1
LENS = 70
DISTANCE = 0.85
TURN = math.radians(28)      # round from straight on, for a three-quarter face
RISE = 0.04                  # camera above the eyes
F_STOP = 2.0

# The armature of each coat's horse, by the API's coatPreset name.
COATS = {
    'black': 'HorseArmature',
    'chestnut': 'HorseArmature_Chestnut',
    'pinto': 'HorseArmature_Pinto',
    'dapple_grey': 'HorseArmature_DappleGrey',
    'grey': 'HorseArmature_White',
    'bay': 'HorseArmature_Bay',
}

scene = bpy.context.scene
for name in ('Env_Haze', 'Env_GodRay_Mesh'):
    obj = bpy.data.objects.get(name)
    if obj:
        obj.hide_render = True

# Every horse on its idle, standing quietly, ears up.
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
scene.render.resolution_x = scene.render.resolution_y = SIZE
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'JPEG'
scene.render.image_settings.quality = 85
if scene.world and scene.world.node_tree:
    background = scene.world.node_tree.nodes.get('Background')
    if background:
        background.inputs[1].default_value = 6.0

camera_data = bpy.data.cameras.new('FaceCamera')
camera_data.lens = LENS
camera_data.dof.use_dof = True
camera_data.dof.aperture_fstop = F_STOP
camera = bpy.data.objects.new('FaceCamera', camera_data)
scene.collection.objects.link(camera)
scene.camera = camera


def area_lamp(name, size, energy, colour):
    data = bpy.data.lights.new(name, 'AREA')
    data.size, data.energy, data.color = size, energy, colour
    lamp = bpy.data.objects.new(name, data)
    scene.collection.objects.link(lamp)
    return lamp


key = area_lamp('Face_Key', 1.2, 90, (1.0, 0.93, 0.82))
fill = area_lamp('Face_Fill', 1.6, 50, (1.0, 0.95, 0.88))


def look_at(obj, target):
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat(
        '-Z', 'Y').to_euler()


def turned(v, angle):
    return Vector((v.x * math.cos(angle) - v.y * math.sin(angle),
                   v.x * math.sin(angle) + v.y * math.cos(angle), 0))


scene.frame_set(FRAME)
for coat, armature_name in COATS.items():
    armature = bpy.data.objects[armature_name]
    bone = armature.pose.bones['Head']
    poll = armature.matrix_world @ bone.head      # between the ears
    muzzle = armature.matrix_world @ bone.tail
    # The way the face looks, level.
    facing = Vector((muzzle.x - poll.x, muzzle.y - poll.y, 0)).normalized()
    face = poll.lerp(muzzle, 0.45) + Vector((0, 0, 0.02))

    view = turned(facing, TURN)
    camera.location = face + view * DISTANCE + Vector((0, 0, RISE))
    look_at(camera, face)
    camera_data.dof.focus_distance = (face - camera.location).length

    key.location = face + turned(facing, -0.9) * 1.1 + Vector((0, 0, 0.9))
    look_at(key, face)
    fill.location = face + turned(facing, 0.9) * 1.3 + Vector((0, 0, 0.3))
    look_at(fill, face)

    path = f'{out_dir}/{coat}.jpg'
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print('wrote', path)
