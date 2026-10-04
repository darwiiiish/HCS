"""Build assets/models/horse_stable_ring.glb from the artist's Blender export.

Usage:
    python tool/build_stable_ring.py <Stable_With_Horse.glb> assets/models/horse_stable_ring.glb

This is step two of two. Step one is tool/export_stable_source.py, which gets
that source GLB out of the artist's .blend with the settings it has to have:

    blender -b <scene.blend> --python tool/export_stable_source.py -- <source.glb>

The artist's scene lays the six stalls out on a ring and includes the ground,
the stall mesh, the Env_* set dressing, and a skinned horse on its own armature
in each stall the artist has filled, and three clips each driving every
armature: Idle_Loop, Greeting_Owner, Nudge and Rear_Up. What the app needs on top of that is each clip
split per horse, so only the bay being looked at has to move. This rewrites the JSON scene graph to
get there:

  * the ground, the six Stall_N nodes and the Env_* dressing are carried over
    exactly as authored (that geometry is the artist's, never recomputed here),
  * so are the lamps: this rebuilds the scene from scratch, so a light left out
    of it is a light the app never gets, and the yard arrives lit by nothing
    but model-viewer's environment image,
  * so is every horse, placed and coated as the artist left it. Each armature
    is matched to the stall it stands in and wrapped in a Bay<n>_HorseRoot
    root, which is the name the app's turntable finds it by
    (kTurntableNodes in lib/screens/horse_selection_screen.dart),
  * each clip is split into one per bay (see CLIPS), Horse_Idle_Bay<n>,
    Horse_Greeting_Bay<n>, Horse_Nudge_Bay<n> and Horse_RearUp_Bay<n> (1-based, the bay's plate
    number), each driving only that bay's horse.

Which bays are occupied is therefore the .blend's decision, not this script's:
a horse added to or taken out of a stall in Blender is a horse added to or
taken out of the app. kMemberStalls in lib/models/horse.dart has to agree, and
test/stable_asset_test.dart fails if it does not.

The clip-per-bay split is what lets the app animate only the horse the camera
is framing. model-viewer plays one clip at a time, so starting a bay's clip
necessarily stops the previous one, and three.js restores the bones it was
driving to their rest pose -- the horses in the bays behind simply stand still.

The horses all share one mesh in the .blend and differ only in the coat
material, but the exporter writes that mesh out once per horse, baked where
each one stands: six different 4MB copies of one horse. Every horse after the
first is drawn from the first one's vertices instead (see
`share_horse_geometry`), any other accessors with identical bytes are merged
(see `dedupe_accessors`), and the binary chunk is then rewritten with only the
data still referenced (see `compact`). A horse costs one material and a few KB
of JSON rather than its whole geometry again, and since three.js caches
geometry by accessor the phone uploads the horse to the GPU once too.

Bay numbering follows angle, not the artist's node names: bay 0 is whichever
stall sits at 0 degrees (dead ahead of the camera on load), and bay n is n x 60
degrees round from it. That is the convention lib/screens/horse_selection_screen
uses to aim the camera, so the two cannot drift apart if the artist renumbers
the stalls. The script refuses to build if the stalls are not a clean 60-degree
ring, or if a horse is not standing in one of them.

Every root node named Env_* is carried through untouched, so the artist can add,
remove or re-dress props without this script being edited. The exceptions are in
EFFECT_ONLY: meshes that only stand for an EEVEE effect, which glTF cannot carry
(see that constant). Lights are carried on being lights rather than on their
names, so renaming the lamps in the .blend cannot put the yard's lighting out.

Prints the framing figures the camera constants in horse_selection_screen.dart
are derived from; re-check them whenever the ground or the ring changes size.
"""
import json
import math
import re
import struct
import sys

SRC, DST = sys.argv[1], sys.argv[2]

BAYS = 6
BAY_DEGREES = 360 / BAYS
ANGLE_TOLERANCE_DEG = 1.0
HORSE_IN_STALL_TOLERANCE_M = 1.0  # a stall is ~1.9m across

# Source action -> the per-bay clip name prefix the app asks for (the bay's
# 1-based plate number follows). Stall.idleClip, Stall.greetingClip and
# Stall.nudgeClip and Stall.rearUpClip in lib/models/horse.dart are the other end of this.
CLIPS = {
    'Idle_Loop': 'Horse_Idle_Bay',
    'Greeting_Owner': 'Horse_Greeting_Bay',
    'Nudge': 'Horse_Nudge_Bay',
    'Rear_Up': 'Horse_RearUp_Bay',
}

# Env_* meshes that exist only to carry an EEVEE effect, and so must not reach
# the app. Blender's volumetrics have no glTF equivalent, and the exporter falls
# back to the surface shader: Env_Haze becomes an *opaque* box standing at head
# height over the whole yard, hiding everything inside it, and Env_GodRay_Mesh
# becomes opaque black. They are dropped here rather than hidden in the .blend so
# the artist keeps them to light and render with.
EFFECT_ONLY = {'Env_Haze', 'Env_GodRay_Mesh'}


def fail(message):
    sys.exit(f'build_stable_ring: {message}')


# --------------------------------------------------------------------------
# Read the source GLB.
# --------------------------------------------------------------------------
d = open(SRC, 'rb').read()
_, _, total = struct.unpack('<III', d[:12])
off, js, binchunk = 12, None, None
while off < total:
    clen = struct.unpack('<I', d[off:off + 4])[0]
    ctype = d[off + 4:off + 8]
    payload = d[off + 8:off + 8 + clen]
    if ctype[:4] == b'JSON':
        js = json.loads(payload.decode('utf-8'))
    else:
        binchunk = payload
    off += 8 + clen

nodes = js['nodes']
scene_roots = js['scenes'][js.get('scene', 0)]['nodes']
by_name = {n.get('name'): i for i, n in enumerate(nodes)}


def angle_of(translation):
    """Bearing of a point round the ring axis, 0 = +Z, increasing towards +X."""
    return math.degrees(math.atan2(translation[0], translation[2])) % 360


def subtree_of(i):
    """Node i and everything below it, parents before children."""
    out = [i]
    for c in nodes[i].get('children', []):
        out.extend(subtree_of(c))
    return out


# --------------------------------------------------------------------------
# Ground and stalls: carried over as authored.
# --------------------------------------------------------------------------
if 'Ground' not in by_name or 'mesh' not in nodes[by_name['Ground']]:
    fail("no mesh node named 'Ground' in the source")
ground = by_name['Ground']

stall_ids = [i for i in scene_roots
             if re.fullmatch(r'Stall_\d+', nodes[i].get('name', ''))
             and 'mesh' in nodes[i]]
if len(stall_ids) != BAYS:
    fail(f'expected {BAYS} Stall_N mesh nodes, found {len(stall_ids)}')

bay_stall = {}
for i in stall_ids:
    t = nodes[i].get('translation')
    if t is None:
        fail(f"{nodes[i]['name']} has no translation")
    angle = angle_of(t)
    bay = round(angle / BAY_DEGREES) % BAYS
    error = abs((angle - bay * BAY_DEGREES + 180) % 360 - 180)
    if error > ANGLE_TOLERANCE_DEG:
        fail(f"{nodes[i]['name']} sits at {angle:.1f} deg, {error:.1f} deg off "
             f'the nearest {BAY_DEGREES:.0f}-degree ring position')
    if bay in bay_stall:
        fail(f"{nodes[i]['name']} and {nodes[bay_stall[bay]]['name']} both map "
             f'to bay {bay}')
    bay_stall[bay] = i

# --------------------------------------------------------------------------
# Set dressing: every Env_* root the artist has put in the scene, bar the
# effect-only ones. Matched by name, not by a fixed list, so re-dressing the
# yard in Blender needs no change here.
# --------------------------------------------------------------------------
env_ids = [i for i in scene_roots
           if nodes[i].get('name', '').startswith('Env_')
           and 'mesh' in nodes[i]
           and nodes[i]['name'] not in EFFECT_ONLY]
dropped = sorted(nodes[i].get('name') for i in scene_roots
                 if nodes[i].get('name') in EFFECT_ONLY)

# The lamps. Apart from model-viewer's environment image these are the only
# light the app has -- glTF carries no world -- so every light in the artist's
# scene is carried over as authored, matched on carrying the lights extension
# rather than on its name.
light_ids = [i for i in scene_roots
             if 'KHR_lights_punctual' in nodes[i].get('extensions', {})]

# copied() re-homes a node without its children, which is safe only while the
# dressing is flat. If the artist ever parents one prop to another, that child
# would silently vanish from the app, so stop instead.
for i in env_ids + light_ids + [ground] + stall_ids:
    if nodes[i].get('children'):
        fail(f"{nodes[i]['name']} has child nodes, which this script would drop; "
             f'teach it to carry subtrees before re-exporting')

radii = [math.hypot(nodes[i]['translation'][0], nodes[i]['translation'][2])
         for i in stall_ids]
RING_RADIUS = sum(radii) / len(radii)
if max(radii) - min(radii) > 0.01:
    fail(f'stalls are not on one circle: radii {min(radii):.3f}..{max(radii):.3f}')

# --------------------------------------------------------------------------
# The horses: every root whose subtree carries a skin, each matched to the
# stall it is standing in.
# --------------------------------------------------------------------------
bay_horse = {}
for i in scene_roots:
    subtree = subtree_of(i)
    if not any('skin' in nodes[j] for j in subtree):
        continue
    at = nodes[i].get('translation', [0.0, 0.0, 0.0])
    bay = min(bay_stall, key=lambda b: math.hypot(
        at[0] - nodes[bay_stall[b]]['translation'][0],
        at[2] - nodes[bay_stall[b]]['translation'][2]))
    stall = nodes[bay_stall[bay]]
    distance = math.hypot(at[0] - stall['translation'][0],
                          at[2] - stall['translation'][2])
    if distance > HORSE_IN_STALL_TOLERANCE_M:
        fail(f"{nodes[i].get('name')} is {distance:.2f}m from the nearest stall, "
             f"{stall['name']}; every horse must stand in a stall")
    if bay in bay_horse:
        fail(f"{nodes[i].get('name')} and {nodes[bay_horse[bay]].get('name')} "
             f"both stand in {stall['name']}")
    bay_horse[bay] = i

if not bay_horse:
    fail('no skinned horse in the source')
OCCUPIED = sorted(bay_horse)

# Every channel of every clip, filed under the action it came from: the
# exporter names each clip after its NLA track, which export_stable_source.py
# names after the action (HORSE_ACTIONS there). A clip the app has no name for
# stops the build rather than being dropped, since a new action in the .blend
# needs a line here and in lib/models/horse.dart before the app can play it.
action_channels = {action: [] for action in CLIPS}
for anim in js.get('animations', []):
    action = anim.get('name')
    if action not in CLIPS:
        fail(f'source clip {action!r} is not one the app plays; add it to '
             f'CLIPS here, or leave it out of HORSE_ACTIONS in '
             f'export_stable_source.py')
    for ch in anim['channels']:
        action_channels[action].append(
            (anim['samplers'][ch['sampler']], ch['target']))

# --------------------------------------------------------------------------
# Rebuild the scene graph.
# --------------------------------------------------------------------------
new_nodes, new_skins, new_anims, roots = [], [], [], []


def add_root(node):
    new_nodes.append(node)
    roots.append(len(new_nodes) - 1)
    return len(new_nodes) - 1


def copied(node):
    """A source node with its (mesh-free) children stripped, safe to re-home."""
    return {k: v for k, v in node.items() if k != 'children'}


add_root(copied(nodes[ground]))
for bay in range(BAYS):
    add_root(copied(nodes[bay_stall[bay]]))
for i in env_ids + light_ids:
    add_root(copied(nodes[i]))

horse_names = {}
for bay in OCCUPIED:
    arm = bay_horse[bay]
    subtree = subtree_of(arm)
    remap = {old: len(new_nodes) + k for k, old in enumerate(subtree)}
    skin_remap = {}
    for old in subtree:
        src = nodes[old]
        n = {'name': f'Bay{bay + 1}_{src.get("name")}'}
        for key in ('translation', 'rotation', 'scale', 'matrix', 'mesh'):
            if key in src:
                n[key] = src[key]
        if 'children' in src:
            n['children'] = [remap[c] for c in src['children']]
        if 'skin' in src:
            if src['skin'] not in skin_remap:
                skin = js['skins'][src['skin']]
                new_skin = {'name': f'Bay{bay + 1}_{skin.get("name")}',
                            'joints': [remap[j] for j in skin['joints']],
                            'inverseBindMatrices': skin['inverseBindMatrices']}
                if 'skeleton' in skin:
                    new_skin['skeleton'] = remap[skin['skeleton']]
                skin_remap[src['skin']] = len(new_skins)
                new_skins.append(new_skin)
            n['skin'] = skin_remap[src['skin']]
        new_nodes.append(n)
    horse_names[bay] = nodes[arm].get('name')

    # One clip per action per bay. Samplers are re-stated per clip but still
    # point at the original accessors, so keyframe data is never duplicated.
    for action, prefix in CLIPS.items():
        samplers, sampler_index, channels = [], {}, []
        for sampler, target in action_channels[action]:
            if target['node'] not in remap:
                continue
            key = id(sampler)
            if key not in sampler_index:
                sampler_index[key] = len(samplers)
                samplers.append(sampler)
            channels.append({'sampler': sampler_index[key],
                             'target': {'node': remap[target['node']],
                                        'path': target['path']}})
        if not channels:
            fail(f'{horse_names[bay]} has no {action} animation driving it')
        new_anims.append({'name': f'{prefix}{bay + 1}',
                          'samplers': samplers, 'channels': channels})

    # A root of its own, so the app's turntable can find the horse by name and
    # turn it with its stall. The armature keeps its authored transform.
    add_root({'name': f'Bay{bay + 1}_HorseRoot', 'children': [remap[arm]]})

js['nodes'] = new_nodes
js['skins'] = new_skins
js['animations'] = new_anims
js['scenes'] = [{'name': 'Ring', 'nodes': roots}]
js['scene'] = 0

# --------------------------------------------------------------------------
# Merge identical geometry, then drop what nothing references.
# --------------------------------------------------------------------------
buffer_views = js['bufferViews']
accessors = js['accessors']


def accessor_refs():
    """Every place in the JSON that names an accessor, as (container, key).

    Each place is yielded once even where the JSON reaches it twice -- the
    per-bay clips share their sampler objects, and the horses their attribute
    maps -- so a caller rewriting the indices never rewrites one twice.
    """
    seen = set()
    for container, key in _accessor_refs():
        if (id(container), key) not in seen:
            seen.add((id(container), key))
            yield container, key


def _accessor_refs():
    for mesh in js['meshes']:
        for prim in mesh['primitives']:
            for key in prim['attributes']:
                yield prim['attributes'], key
            if 'indices' in prim:
                yield prim, 'indices'
            for target in prim.get('targets', []):
                for key in target:
                    yield target, key
    for skin in js['skins']:
        if 'inverseBindMatrices' in skin:
            yield skin, 'inverseBindMatrices'
    for anim in js['animations']:
        for sampler in anim['samplers']:
            yield sampler, 'input'
            yield sampler, 'output'


def view_bytes(v):
    view = buffer_views[v]
    start = view.get('byteOffset', 0)
    return binchunk[start:start + view['byteLength']]


def read_floats(accessor_index):
    """An accessor of floats as a flat list."""
    a = accessors[accessor_index]
    if a['componentType'] != 5126:
        fail(f'accessor {accessor_index} is not float')
    width = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[a['type']]
    view = buffer_views[a['bufferView']]
    start = view.get('byteOffset', 0) + a.get('byteOffset', 0)
    stride = view.get('byteStride', 4 * width)
    out = []
    for k in range(a['count']):
        out.extend(struct.unpack_from(f'<{width}f', binchunk, start + k * stride))
    return out


def mat_mul(a, b):
    """Product of two column-major 4x4 matrices, as glTF stores them."""
    return [sum(a[r + 4 * k] * b[k + 4 * c] for k in range(4))
            for c in range(4) for r in range(4)]


def mat_inverse_rigid(m):
    """Inverse of a column-major rotation + uniform scale + translation."""
    scale2 = m[0] ** 2 + m[1] ** 2 + m[2] ** 2
    rt = [m[0], m[4], m[8], 0, m[1], m[5], m[9], 0, m[2], m[6], m[10], 0,
          0, 0, 0, 1]
    rt = [v / scale2 if i % 4 != 3 else v for i, v in enumerate(rt)]
    rt[15] = 1.0
    t = [-(rt[r] * m[12] + rt[r + 4] * m[13] + rt[r + 8] * m[14])
         for r in range(3)]
    rt[12], rt[13], rt[14] = t
    return rt


def share_horse_geometry():
    """Draw every horse from the first one's vertices, if they are one horse.

    The exporter writes a skinned mesh's vertices where the horse stands, so
    six copies of one horse are six different sets of bytes that
    `dedupe_accessors` cannot merge. They do not have to be: skinning places a
    vertex by its joints alone -- joint world matrix times inverse bind matrix
    -- so a horse whose armature is the first horse's turned about the ring
    can be drawn from the first horse's vertices and inverse bind matrices,
    driven by its own joints. It lands in its own stall, and keeps its own
    material, which is all that differs between the coats.

    This is checked rather than assumed, per horse: every joint's bind pose
    must be the first horse's under one rigid transform, and the mesh must be
    the same size and sit where that transform puts the first one. A horse
    that fails keeps the geometry the exporter wrote for it.

    Returns (shared, kept): the bays drawn from the first horse's geometry,
    and those left with their own.
    """
    skinned = [n for n in js['nodes'] if 'skin' in n]
    base = skinned[0]
    base_skin = js['skins'][base['skin']]
    base_ibm = read_floats(base_skin['inverseBindMatrices'])
    base_prims = js['meshes'][base['mesh']]['primitives']
    shared, kept = [], []

    def centroid(prim, transform=None):
        p = read_floats(prim['attributes']['POSITION'])
        n = len(p) // 3
        c = [sum(p[k::3]) / n for k in range(3)]
        if transform is not None:
            c = [sum(transform[r + 4 * k] * c[k] for k in range(3))
                 + transform[12 + r] for r in range(3)]
        return c

    for node in skinned[1:]:
        skin = js['skins'][node['skin']]
        ibm = read_floats(skin['inverseBindMatrices'])
        prims = js['meshes'][node['mesh']]['primitives']
        ok = len(ibm) == len(base_ibm) and len(prims) == len(base_prims)
        if ok:
            # R carries the first horse's rest pose onto this one's: joint j's
            # rest world matrix is inverse(IBM_j), so R = inv(IBM_n0) IBM_00.
            R = mat_mul(mat_inverse_rigid(ibm[:16]), base_ibm[:16])
            for j in range(len(ibm) // 16):
                want = mat_mul(R, mat_inverse_rigid(base_ibm[16 * j:16 * j + 16]))
                got = mat_inverse_rigid(ibm[16 * j:16 * j + 16])
                if max(abs(x - y) for x, y in zip(want, got)) > 1e-3:
                    ok = False
                    break
        if ok:
            for a, b in zip(base_prims, prims):
                if (accessors[a['attributes']['POSITION']]['count']
                        != accessors[b['attributes']['POSITION']]['count']
                        or set(a['attributes']) != set(b['attributes'])):
                    ok = False
                    break
                moved, own = centroid(a, R), centroid(b)
                if max(abs(x - y) for x, y in zip(moved, own)) > 1e-3:
                    ok = False
                    break
        if not ok:
            kept.append(node['name'])
            continue

        js['meshes'].append({
            'name': js['meshes'][node['mesh']].get('name'),
            'primitives': [dict(a, material=b['material'])
                           if 'material' in b else dict(a)
                           for a, b in zip(base_prims, prims)],
        })
        node['mesh'] = len(js['meshes']) - 1
        skin['inverseBindMatrices'] = base_skin['inverseBindMatrices']
        shared.append(node['name'])
    return shared, kept


def dedupe_accessors():
    """Point every accessor reference at the first one with the same bytes.

    Two accessors are the same when they read the same bytes the same way:
    equal type, component type, count, normalisation and offset into a view
    of equal content and stride. Sparse accessors are left alone.
    """
    first, merged = {}, 0
    canonical = {}
    for i, a in enumerate(accessors):
        if 'bufferView' not in a or 'sparse' in a:
            continue
        view = buffer_views[a['bufferView']]
        key = (a['type'], a['componentType'], a['count'],
               a.get('normalized', False), a.get('byteOffset', 0),
               view.get('byteStride'), view_bytes(a['bufferView']))
        if key in first:
            canonical[i] = first[key]
            merged += 1
        else:
            first[key] = i
    for container, key in accessor_refs():
        container[key] = canonical.get(container[key], container[key])
    return merged


def compact():
    """Keep only referenced meshes, accessors and bufferViews, and repack.

    Returns the new binary chunk. Views are laid back to back on 8-byte
    boundaries, which satisfies every component type's alignment.
    """
    global binchunk
    used_meshes = sorted({n['mesh'] for n in js['nodes'] if 'mesh' in n})
    mesh_map = {old: k for k, old in enumerate(used_meshes)}
    js['meshes'] = [js['meshes'][i] for i in used_meshes]
    for n in js['nodes']:
        if 'mesh' in n:
            n['mesh'] = mesh_map[n['mesh']]

    used_acc = sorted({c[k] for c, k in accessor_refs()})
    acc_map = {old: k for k, old in enumerate(used_acc)}
    for container, key in list(accessor_refs()):
        container[key] = acc_map[container[key]]
    js['accessors'] = [accessors[i] for i in used_acc]

    used_views = {a['bufferView'] for a in js['accessors'] if 'bufferView' in a}
    for a in js['accessors']:
        sparse = a.get('sparse')
        if sparse:
            used_views.add(sparse['indices']['bufferView'])
            used_views.add(sparse['values']['bufferView'])
    for image in js.get('images', []):
        if 'bufferView' in image:
            used_views.add(image['bufferView'])
    used_views = sorted(used_views)
    view_map = {old: k for k, old in enumerate(used_views)}

    out, new_views = bytearray(), []
    for old in used_views:
        out += b'\x00' * ((8 - len(out) % 8) % 8)
        view = dict(buffer_views[old])
        chunk = view_bytes(old)
        view['byteOffset'] = len(out)
        view['buffer'] = 0
        new_views.append(view)
        out += chunk
    js['bufferViews'] = new_views
    for a in js['accessors']:
        if 'bufferView' in a:
            a['bufferView'] = view_map[a['bufferView']]
        sparse = a.get('sparse')
        if sparse:
            sparse['indices']['bufferView'] = view_map[sparse['indices']['bufferView']]
            sparse['values']['bufferView'] = view_map[sparse['values']['bufferView']]
    for image in js.get('images', []):
        if 'bufferView' in image:
            image['bufferView'] = view_map[image['bufferView']]
    js['buffers'] = [{'byteLength': len(out)}]
    binchunk = bytes(out)


shared_horses, own_horses = share_horse_geometry()
merged_accessors = dedupe_accessors()
compact()

# --------------------------------------------------------------------------
# Write the destination GLB.
# --------------------------------------------------------------------------
jsonbytes = json.dumps(js, separators=(',', ':')).encode('utf-8')
jsonbytes += b' ' * ((4 - len(jsonbytes) % 4) % 4)
binpad = b'\x00' * ((4 - len(binchunk) % 4) % 4)
out_total = 12 + 8 + len(jsonbytes) + 8 + len(binchunk) + len(binpad)
with open(DST, 'wb') as f:
    f.write(struct.pack('<III', 0x46546C67, 2, out_total))
    f.write(struct.pack('<I', len(jsonbytes)) + b'JSON' + jsonbytes)
    f.write(struct.pack('<I', len(binchunk) + len(binpad)) + b'BIN\x00'
            + binchunk + binpad)

print(f'wrote {DST}')
print(f'  {out_total:,} bytes (source {total:,}; '
      f'{merged_accessors} duplicate accessors merged)')
print(f'  ring radius {RING_RADIUS:.3f}m')
if shared_horses:
    print(f'  {len(shared_horses)} horses drawn from the first horse geometry')
for name in own_horses:
    print(f'  {name} is not the first horse turned about the ring, so it keeps '
          f'its own geometry')
for bay in range(BAYS):
    occupant = horse_names[bay] if bay in bay_horse else 'vacant'
    print(f"  bay {bay + 1} ({bay * BAY_DEGREES:5.1f} deg): "
          f"{nodes[bay_stall[bay]]['name']}  {occupant}")
print(f'  dressing: {len(env_ids)} Env_* props carried '
      f'({", ".join(nodes[i]["name"] for i in env_ids)})')
if dropped:
    print(f'  dropped as effect-only: {", ".join(dropped)}')
if light_ids:
    print(f'  lighting: {len(light_ids)} lamps carried '
          f'({", ".join(nodes[i]["name"] for i in light_ids)})')
else:
    print('  lighting: no lamps in the source, so the app will show the yard '
          "by model-viewer's environment image alone; export_lights must be on "
          'in tool/export_stable_source.py')
print(f'  nodes={len(new_nodes)} skins={len(new_skins)}')
for a in new_anims:
    print(f'  clip {a["name"]}: {len(a["channels"])} channels')
