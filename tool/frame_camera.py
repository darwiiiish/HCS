"""Derive the camera constants for the stable screen from the ring GLB.

Usage:
    python tool/frame_camera.py assets/models/horse_stable_ring.glb --distance 3.27

The screen asks model-viewer for its camera distance as a *percentage* of a
framing distance model-viewer works out for itself, and model-viewer silently
clamps every request to a floor. Both depend on the size of the scene, so a
change to the ground or the ring changes what a given percentage means -- and
can pin the camera at a distance nobody asked for without any error. This
script reproduces model-viewer's arithmetic (transcribed from
model_viewer.min.js in flutter_3d_controller 2.3.0) so the constants in
lib/screens/horse_selection_screen.dart can be re-derived rather than guessed:

  R          = farthest distance from the camera target to any vertex
  framing    = R / sin(30deg / 2)                 the distance '100%' means
  floor      = 2.2 * R                            default min-camera-orbit
  ceiling    = 1.05 * framing                     default max-camera-orbit
  percentage = distance / framing * 100

The camera aims at each bay's centre in turn, so R is measured from all six.
One percentage only fits every bay if R is the same for all of them, i.e. the
ground is rotationally symmetric; the script says so if it is not.

Skinned meshes (the horses) are not measured vertex by vertex. They stand inside
the ring, so their bones stand in for them: if any bone were farther from the
target than every static vertex, R would use it.
"""
import argparse
import json
import math
import re
import struct
import sys

FRAMED_FOV = math.radians(30)   # model-viewer's default 'auto' field of view
FLOOR_FACTOR = 2.2
CEILING_FACTOR = 1.05
BAYS = 6

COMPONENT = {5120: ('b', 1), 5121: ('B', 1), 5122: ('h', 2), 5123: ('H', 2),
             5125: ('I', 4), 5126: ('f', 4)}
WIDTH = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}

parser = argparse.ArgumentParser(description=__doc__.split('\n')[0])
parser.add_argument('glb')
parser.add_argument('--distance', type=float, required=True,
                    help='wanted camera distance from the aim point, metres')
parser.add_argument('--aim-height', type=float, default=0.0,
                    help='height of the aim point above the origin (default 0.0, '
                         'the stall centre the screen aims at)')
parser.add_argument('--aspect', type=float, default=390 / 430,
                    help='stage width / height (default 390/430)')
args = parser.parse_args()

# --------------------------------------------------------------------------
# GLB parsing.
# --------------------------------------------------------------------------
data = open(args.glb, 'rb').read()
_, _, total = struct.unpack('<III', data[:12])
off, js, blob = 12, None, None
while off < total:
    clen = struct.unpack('<I', data[off:off + 4])[0]
    kind = data[off + 4:off + 8]
    body = data[off + 8:off + 8 + clen]
    if kind[:4] == b'JSON':
        js = json.loads(body.decode('utf-8'))
    else:
        blob = body
    off += 8 + clen


def read_vec3(accessor_index):
    a = js['accessors'][accessor_index]
    view = js['bufferViews'][a['bufferView']]
    fmt, size = COMPONENT[a['componentType']]
    n = WIDTH[a['type']]
    stride = view.get('byteStride') or n * size
    base = view.get('byteOffset', 0) + a.get('byteOffset', 0)
    return [struct.unpack_from('<' + fmt * n, blob, base + i * stride)
            for i in range(a['count'])]


# --------------------------------------------------------------------------
# Node world matrices (row-major 4x4).
# --------------------------------------------------------------------------
def local_matrix(node):
    x, y, z, w = node.get('rotation', (0, 0, 0, 1))
    sx, sy, sz = node.get('scale', (1, 1, 1))
    tx, ty, tz = node.get('translation', (0, 0, 0))
    r = [[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
         [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
         [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]
    return [[r[0][0] * sx, r[0][1] * sy, r[0][2] * sz, tx],
            [r[1][0] * sx, r[1][1] * sy, r[1][2] * sz, ty],
            [r[2][0] * sx, r[2][1] * sy, r[2][2] * sz, tz],
            [0, 0, 0, 1]]


def multiply(a, b):
    return [[sum(a[i][k] * b[k][j] for k in range(4)) for j in range(4)]
            for i in range(4)]


nodes = js['nodes']
identity = [[1 if i == j else 0 for j in range(4)] for i in range(4)]
world = {}


def walk(i, parent):
    world[i] = multiply(parent, local_matrix(nodes[i]))
    for c in nodes[i].get('children', []):
        walk(c, world[i])


for root in js['scenes'][js.get('scene', 0)]['nodes']:
    walk(root, identity)

# --------------------------------------------------------------------------
# Every point that counts towards the bounding sphere.
# --------------------------------------------------------------------------
points = []
for i, node in enumerate(nodes):
    if 'mesh' not in node or 'skin' in node:
        continue
    m = world[i]
    for prim in js['meshes'][node['mesh']]['primitives']:
        for vx, vy, vz in read_vec3(prim['attributes']['POSITION']):
            points.append((m[0][0] * vx + m[0][1] * vy + m[0][2] * vz + m[0][3],
                           m[1][0] * vx + m[1][1] * vy + m[1][2] * vz + m[1][3],
                           m[2][0] * vx + m[2][1] * vy + m[2][2] * vz + m[2][3]))
static_points = len(points)
for skin in js.get('skins', []):
    for j in skin['joints']:
        points.append((world[j][0][3], world[j][1][3], world[j][2][3]))

# --------------------------------------------------------------------------
# The ring the camera aims round.
# --------------------------------------------------------------------------
stalls = [n for n in nodes if re.fullmatch(r'Stall_\d+', n.get('name', ''))
          and 'mesh' in n]
if len(stalls) != BAYS:
    sys.exit(f'expected {BAYS} Stall_N nodes, found {len(stalls)}')
radii = [math.hypot(n['translation'][0], n['translation'][2]) for n in stalls]
ring = sum(radii) / BAYS

# --------------------------------------------------------------------------
# model-viewer's framing arithmetic, per bay.
# --------------------------------------------------------------------------
rows = []
for bay in range(BAYS):
    theta = math.radians(bay * 60)
    tx, ty, tz = ring * math.sin(theta), args.aim_height, ring * math.cos(theta)
    far = 0.0
    for px, py, pz in points:
        far = max(far, (px - tx) ** 2 + (py - ty) ** 2 + (pz - tz) ** 2)
    radius = math.sqrt(far)
    framing = radius / math.sin(FRAMED_FOV / 2)
    ideal_aspect = max(
        math.hypot(px - tx, pz - tz) / (framing - abs(py - ty))
        for px, py, pz in points) / math.tan(FRAMED_FOV / 2)
    vfov = 2 * math.degrees(math.atan(
        math.tan(FRAMED_FOV / 2) * max(1, ideal_aspect / args.aspect)))
    rows.append((bay, radius, framing, vfov))

print(f'{args.glb}: {static_points:,} static vertices, ring radius {ring:.3f}m, '
      f'aim height {args.aim_height}m')
print(f'{"bay":>4} {"R (m)":>8} {"framing (m)":>12} {"floor (m)":>10} '
      f'{"ceiling (m)":>12} {"vFOV":>7}')
for bay, radius, framing, vfov in rows:
    print(f'{bay + 1:>4} {radius:>8.3f} {framing:>12.2f} '
          f'{FLOOR_FACTOR * radius:>10.2f} {CEILING_FACTOR * framing:>12.2f} '
          f'{vfov:>7.2f}')

spread = max(r[1] for r in rows) - min(r[1] for r in rows)
radius, framing = rows[0][1], rows[0][2]
percent = args.distance / framing * 100
print()
if spread > 0.01:
    print(f'WARNING: R varies by {spread:.3f}m between bays, so the same '
          f'percentage frames each bay slightly differently.')
else:
    print(f'R is the same for every bay, so one percentage fits them all.')
print(f'for a camera {args.distance}m from the aim point:')
print(f'  _kOrbitRadius = {percent:.1f}   '
      f'(which resolves to {round(percent, 1) / 100 * framing:.2f}m)')
if args.distance < FLOOR_FACTOR * radius:
    print(f'  NOTE: {args.distance}m is under model-viewer\'s own floor of '
          f'{FLOOR_FACTOR * radius:.2f}m, so _kMinCameraRadius must stay below '
          f'{args.distance}m or the request is clamped to the floor.')
