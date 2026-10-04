"""Paint the manes and tails of the coat textures black, from the Midnight coat.

Usage:
    blender -b <scene.blend> --python tool/blacken_manes.py -- <out.blend>

Run it on the .blend from before any painting: it blends into the coats, so a
second pass over an already painted file only darkens the edges further.

All six horses share one mesh and one UV layout, so the Midnight horse's own
hair pixels (Image_0.002_1k) are copied into the other five coats wherever the
mesh is hair, keeping its strand detail rather than a flat black.

Hair is found from the geometry. The mane and tail are far denser than the
body, so each vertex scores by how many others lie within 3cm, counted only on
the neck, chest, spine and tail bones, and never in front of the poll (POLL_Y,
just behind the ears): the face is dense too, and counting it put a black
blotch on the forehead. The score is then smoothed over the mesh's edges, which
fills the pinholes a raw threshold leaves in the mane, and interpolated across
each triangle and feathered (EDGE_LO..EDGE_HI) so the mane's edge is a line
rather than the jagged outline of whole triangles. Writes a copy; the input
.blend is not modified.
"""
import bpy, sys, numpy as np
from collections import Counter
args = sys.argv[sys.argv.index('--') + 1:]
src_blend_out = args[0]
COATS = ['Horse_Bay_BaseColor_1k', 'Horse_Chestnut_BaseColor_1k', 'Horse_Pinto_BaseColor_1k',
         'Horse_DappleGrey_BaseColor_1k', 'Horse_White_BaseColor_1k']
SOURCE = 'Image_0.002_1k'
HAIR_BONES = {'Neck_01', 'Neck_02', 'Head', 'Chest', 'Spine_01', 'Spine_02', 'Tail_01', 'Tail_02'}
POLL_Y = -0.64          # just behind the ears: nothing in front of this is mane
DENSE_LO, DENSE_HI = 25, 70
SMOOTH_ITERS = 12
EDGE_LO, EDGE_HI = 0.40, 0.60

o = bpy.data.objects['MidnightHorse_Mobile']; me = o.data
n = len(me.vertices)
co = np.zeros(n * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
names = [g.name for g in o.vertex_groups]
dom = []
for v in me.vertices:
    best = max(v.groups, key=lambda g: g.weight, default=None)
    dom.append(names[best.group] if best else '')
dom = np.array(dom)
r = 0.03
cell = np.floor(co / r).astype(np.int64)
keys = [tuple(c) for c in cell]
cnt = Counter(keys)
dens = np.array([sum(cnt.get((k[0]+a, k[1]+b, k[2]+c), 0)
                     for a in (-1, 0, 1) for b in (-1, 0, 1) for c in (-1, 0, 1)) for k in keys], np.float32)
eligible = np.isin(dom, list(HAIR_BONES))
tail = np.isin(dom, ['Tail_01', 'Tail_02'])
eligible &= tail | (co[:, 1] > POLL_Y)
score = np.clip((dens - DENSE_LO) / (DENSE_HI - DENSE_LO), 0, 1) * eligible

# Smooth the score over the mesh's edges: fills pinholes in the mane, drops specks.
ev = np.zeros(len(me.edges) * 2, np.int32); me.edges.foreach_get('vertices', ev); ev = ev.reshape(-1, 2)
deg = np.bincount(ev.ravel(), minlength=n).astype(np.float32) + 1
for _ in range(SMOOTH_ITERS):
    acc = score.copy()
    np.add.at(acc, ev[:, 0], score[ev[:, 1]])
    np.add.at(acc, ev[:, 1], score[ev[:, 0]])
    score = acc / deg * eligible
print('HAIR verts', int((score > 0.5).sum()), 'of', n)

me.calc_loop_triangles()
nt = len(me.loop_triangles)
tri_v = np.zeros(nt * 3, np.int32); me.loop_triangles.foreach_get('vertices', tri_v); tri_v = tri_v.reshape(-1, 3)
tri_l = np.zeros(nt * 3, np.int32); me.loop_triangles.foreach_get('loops', tri_l); tri_l = tri_l.reshape(-1, 3)
uv = np.zeros(len(me.loops) * 2, np.float32); me.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)

img0 = bpy.data.images[SOURCE]; W, H = img0.size
S = np.zeros((H, W), np.float32); covered = np.zeros((H, W), bool)
for t in range(nt):
    sv = score[tri_v[t]]
    p = uv[tri_l[t]] * [W, H]
    x0, y0 = np.floor(p.min(0)).astype(int); x1, y1 = np.ceil(p.max(0)).astype(int)
    x0, y0 = max(x0, 0), max(y0, 0); x1, y1 = min(x1, W - 1), min(y1, H - 1)
    if x1 < x0 or y1 < y0: continue
    xs, ys = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
    (ax, ay), (bx, by), (cx, cy) = p
    den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
    if abs(den) < 1e-12: continue
    l1 = ((by - cy) * (xs - cx) + (cx - bx) * (ys - cy)) / den
    l2 = ((cy - ay) * (xs - cx) + (ax - cx) * (ys - cy)) / den
    l3 = 1 - l1 - l2
    inside = (l1 >= -0.02) & (l2 >= -0.02) & (l3 >= -0.02)
    val = l1 * sv[0] + l2 * sv[1] + l3 * sv[2]
    sub = S[y0:y1 + 1, x0:x1 + 1]; cov = covered[y0:y1 + 1, x0:x1 + 1]
    sub[inside] = val[inside]; cov |= inside
# Carry each island's edge value out into the empty gutter, so filtering and
# mipmaps sample the same colour just past the island edge.
for _ in range(8):
    g = S.copy()
    for sh in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        g = np.maximum(g, np.roll(S, sh, axis=(0, 1)))
    S = np.where(covered, S, g)
alpha = np.clip((S - EDGE_LO) / (EDGE_HI - EDGE_LO), 0, 1)
alpha = alpha * alpha * (3 - 2 * alpha)
alpha = alpha[..., None]

src = np.zeros(W * H * 4, np.float32); img0.pixels.foreach_get(src); src = src.reshape(H, W, 4)
for name in COATS:
    im = bpy.data.images[name]
    px = np.zeros(W * H * 4, np.float32); im.pixels.foreach_get(px); px = px.reshape(H, W, 4)
    px[..., :3] = px[..., :3] * (1 - alpha) + src[..., :3] * alpha
    im.pixels.foreach_set(px.ravel()); im.update(); im.pack()
    print('PAINTED', name)
bpy.ops.wm.save_as_mainfile(filepath=src_blend_out, copy=True)
print('SAVED')
