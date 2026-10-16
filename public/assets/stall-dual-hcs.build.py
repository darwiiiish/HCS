"""HCS stall overlay v2: head included, leg identity held, jitter removed.

usage: python render_overlay_v2.py <dlc.h5> <raw.mp4> <out_dir> [preview_only]
"""
import sys, os
import numpy as np
import pandas as pd
import cv2
from scipy.ndimage import gaussian_filter1d, median_filter
from PIL import Image, ImageDraw, ImageFont

h5, video, out = sys.argv[1:4]
preview_only = len(sys.argv) > 4
os.makedirs(out + "/frames", exist_ok=True)

df = pd.read_hdf(h5)
N = len(df)

def raw(bp):
    s = df.xs(bp, level="bodyparts", axis=1)
    g = lambda c: s.xs(c, level="coords", axis=1).iloc[:, 0].to_numpy(float).copy()
    return g("x"), g("y"), g("likelihood")

# ---- 1. fuse redundant / weak points into the joints we draw -------------------------------
def fuse(names, conf):
    xs, ys, ws = [], [], []
    for n in names:
        x, y, p = raw(n)
        w = np.where((p > conf) & np.isfinite(x), p, 0.0)
        xs.append(np.nan_to_num(x) * w); ys.append(np.nan_to_num(y) * w); ws.append(w)
    W = np.sum(ws, 0)
    with np.errstate(invalid="ignore", divide="ignore"):
        x = np.sum(xs, 0) / W; y = np.sum(ys, 0) / W
    x[W == 0] = np.nan; y[W == 0] = np.nan
    return x, y, np.max(ws, 0)

LIMB = 0.30
HEAD = 0.15  # the head is low and at the frame edge, so its points score lower; smoothing does the rest
J = {
    "tail_base": fuse(["tail_base", "back_end"], LIMB),
    "tail_end": fuse(["tail_end"], LIMB),
    "back_middle": fuse(["back_middle"], LIMB),
    "withers": fuse(["back_base", "neck_end"], LIMB),
    "neck": fuse(["neck_base"], LIMB),
    "eye": fuse(["right_eye", "left_eye"], HEAD),
    "muzzle": fuse(["nose", "upper_jaw"], HEAD),
}
for end in ("front", "back"):
    for side in ("left", "right"):
        for seg in ("thai", "knee", "paw"):
            J[f"{end}_{side}_{seg}"] = fuse([f"{end}_{side}_{seg}"], LIMB)

# ---- 2. hold left/right identity: DLC swaps the near and far leg when they cross --------------
def fix_swaps(end):
    segs = ("thai", "knee", "paw")
    L = [J[f"{end}_left_{s}"] for s in segs]; R = [J[f"{end}_right_{s}"] for s in segs]
    stackL = np.stack([np.stack(a[:2]) for a in L]); stackR = np.stack([np.stack(a[:2]) for a in R])  # (3,2,N)
    prevL = prevR = None
    swaps = 0
    for t in range(N):
        l, r = stackL[:, :, t], stackR[:, :, t]
        if prevL is not None:
            keep = np.nansum(np.hypot(*(l - prevL).T)) + np.nansum(np.hypot(*(r - prevR).T))
            swap = np.nansum(np.hypot(*(r - prevL).T)) + np.nansum(np.hypot(*(l - prevR).T))
            if swap < 0.7 * keep:
                stackL[:, :, t], stackR[:, :, t] = r.copy(), l.copy(); swaps += 1
        cl, cr = stackL[:, :, t], stackR[:, :, t]
        prevL = np.where(np.isfinite(cl), cl, prevL if prevL is not None else cl)
        prevR = np.where(np.isfinite(cr), cr, prevR if prevR is not None else cr)
    for k, s in enumerate(segs):
        J[f"{end}_left_{s}"] = (stackL[k, 0], stackL[k, 1], J[f"{end}_left_{s}"][2])
        J[f"{end}_right_{s}"] = (stackR[k, 0], stackR[k, 1], J[f"{end}_right_{s}"][2])
    print(end, "swaps fixed:", swaps)
fix_swaps("front"); fix_swaps("back")

# Single joints swap too (a knee jumps to the other leg while the paw stays): fix each pair
# against a slow reference of where that joint has been.
def fix_joint_swaps(a, b):
    ax, ay, ap = J[a]; bx, by, bp = J[b]
    ax, ay, bx, by = ax.copy(), ay.copy(), bx.copy(), by.copy()
    ref = lambda v: pd.Series(v).interpolate(limit_direction="both").rolling(31, center=True, min_periods=1).median().to_numpy()
    rax, ray, rbx, rby = ref(ax), ref(ay), ref(bx), ref(by)
    keep = np.hypot(ax - rax, ay - ray) + np.hypot(bx - rbx, by - rby)
    swap = np.hypot(bx - rax, by - ray) + np.hypot(ax - rbx, ay - rby)
    m = np.nan_to_num(swap) < 0.6 * np.nan_to_num(keep, nan=0)
    ax[m], bx[m] = bx[m].copy(), ax[m].copy(); ay[m], by[m] = by[m].copy(), ay[m].copy()
    J[a], J[b] = (ax, ay, ap), (bx, by, bp)
    return int(m.sum())
# Chain consistency: a knee belongs to the leg whose thigh and hoof it sits between. Per frame,
# pick the knee (then thigh) pairing that gives the shorter total bone length.
def fix_chain(end):
    g = lambda n: np.stack(J[n][:2])
    counts = {}
    for mid, nbrs in (("knee", ("thai", "paw")), ("thai", ("knee",))):
        L, R = g(f"{end}_left_{mid}"), g(f"{end}_right_{mid}")
        cost = lambda a, side: sum(np.hypot(*(a - g(f"{end}_{side}_{n}"))) for n in nbrs)
        keep = cost(L, "left") + cost(R, "right"); swap = cost(R, "left") + cost(L, "right")
        m = np.nan_to_num(swap, nan=np.inf) < 0.85 * np.nan_to_num(keep, nan=np.inf)
        L2, R2 = L.copy(), R.copy(); L2[:, m], R2[:, m] = R[:, m], L[:, m]
        J[f"{end}_left_{mid}"] = (L2[0], L2[1], J[f"{end}_left_{mid}"][2])
        J[f"{end}_right_{mid}"] = (R2[0], R2[1], J[f"{end}_right_{mid}"][2])
        counts[mid] = int(m.sum())
    print(end, "chain swaps:", counts)
fix_chain("front"); fix_chain("back")

for end in ("front", "back"):
    print(end, "joint swaps:", {s: fix_joint_swaps(f"{end}_left_{s}", f"{end}_right_{s}") for s in ("thai", "knee", "paw")})

# ---- 3. clean: reject outliers, fill gaps, smooth hard ---------------------------------------
def clean(x, y, sigma, gate):
    out = []
    for a in (x, y):
        s = pd.Series(a)
        med = s.interpolate(limit_direction="both").rolling(21, center=True, min_periods=1).median()
        a = a.copy(); a[((s - med).abs() > gate).to_numpy()] = np.nan
        a = pd.Series(a).interpolate(limit_direction="both").to_numpy()
        a = median_filter(a, 9, mode="nearest")
        out.append(gaussian_filter1d(a, sigma, mode="nearest"))
    return out

vis = {k: float(np.mean(np.isfinite(v[0]))) for k, v in J.items()}
print("coverage:", {k: round(v, 2) for k, v in vis.items()})
SIGMA = {"eye": 4.5, "muzzle": 4.5, "neck": 4.0, "withers": 4.0, "back_middle": 4.0, "tail_base": 3.5, "tail_end": 2.5}
pts = {}
for k, (x, y, p) in J.items():
    if vis[k] < 0.25:
        continue
    pts[k] = clean(x, y, SIGMA.get(k, 3.0), 30 if k in ("eye", "muzzle") else 40)

# ---- 3b. pin points to the image ------------------------------------------------------------
# DLC re-estimates every joint from scratch each frame, so even after smoothing a planted hoof
# drifts a few px. Carry each joint with Lucas-Kanade optical flow on the real pixels (the camera
# is static, so a still hoof gives zero flow) and pull it toward the DLC track only slowly.
def pin_to_image(pts, alpha=0.06, max_err=6.0):
    cap = cv2.VideoCapture(video)
    names = list(pts)
    # the correction only needs to stop slow drift, so it follows a heavily smoothed DLC track
    pts = {k: [gaussian_filter1d(v[0], 10, mode="nearest"), gaussian_filter1d(v[1], 10, mode="nearest")] for k, v in pts.items()}
    cur = np.array([[pts[k][0][0], pts[k][1][0]] for k in names], np.float32)
    out = {k: ([cur[i, 0]], [cur[i, 1]]) for i, k in enumerate(names)}
    ok, frame = cap.read(); prev = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
    lk = dict(winSize=(31, 31), maxLevel=3, criteria=(cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 30, 0.01))
    for t in range(1, N):
        ok, frame = cap.read()
        if not ok: break
        g = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
        nxt, st, err = cv2.calcOpticalFlowPyrLK(prev, g, cur.reshape(-1, 1, 2), None, **lk)
        back, st2, _ = cv2.calcOpticalFlowPyrLK(g, prev, nxt, None, **lk)
        fb = np.linalg.norm(back.reshape(-1, 2) - cur, axis=1)
        good = (st.ravel() == 1) & (st2.ravel() == 1) & (fb < 1.0)
        moved = np.where(good[:, None], nxt.reshape(-1, 2), cur)
        # flow moves of a pixel or so are sensor noise on a static scene; ignore them
        step = moved - cur
        step[np.linalg.norm(step, axis=1) < 0.35] = 0
        moved = cur + step
        target = np.array([[pts[k][0][t], pts[k][1][t]] for k in names], np.float32)
        gap = target - moved
        far = np.linalg.norm(gap, axis=1) > 25  # flow lost the joint: catch up faster
        a = np.where(far, 0.35, alpha)[:, None]
        cur = (moved + a * gap).astype(np.float32)
        for i, k in enumerate(names):
            out[k][0].append(cur[i, 0]); out[k][1].append(cur[i, 1])
        prev = g
    return {k: [gaussian_filter1d(np.array(v[0]), 1.2, mode="nearest"), gaussian_filter1d(np.array(v[1]), 1.2, mode="nearest")] for k, v in out.items()}

before = {k: float(np.sum(np.hypot(np.diff(v[0]), np.diff(v[1])))) for k, v in pts.items()}
pts = pin_to_image(pts)
after = {k: float(np.sum(np.hypot(np.diff(v[0]), np.diff(v[1])))) for k, v in pts.items()}
print("path length px (dlc smoothed -> pinned):", {k: f"{before[k]:.0f}->{after[k]:.0f}" for k in pts})

# ---- 4. skeleton -----------------------------------------------------------------------------
edges = [("tail_base", "tail_end"), ("tail_base", "back_middle"), ("back_middle", "withers"),
         ("withers", "neck"), ("neck", "eye"), ("eye", "muzzle")]
# Hind legs hang from the hip, not the tail head. DLC's hind "thai" lands on the stifle, which
# makes each leg a sharp V that crosses its partner on this camera angle, so it is not drawn.
if "tail_base" in pts and "back_middle" in pts:
    pts["hip"] = [0.7 * pts["tail_base"][k] + 0.3 * pts["back_middle"][k] for k in (0, 1)]
    edges = [("hip" if a == "tail_base" and b == "back_middle" else a, b) for a, b in edges] + [("tail_base", "hip")]
# Same for the front: DLC's withers sits up the neck with the head down, so the forelegs hang
# from a shoulder point between it and mid-back.
if "withers" in pts and "back_middle" in pts:
    pts["shoulder"] = [0.6 * pts["withers"][k] + 0.4 * pts["back_middle"][k] for k in (0, 1)]
    edges = [e for e in edges if e != ("back_middle", "withers")] + [("back_middle", "shoulder"), ("shoulder", "withers")]
for side in ("left", "right"):
    edges += [("hip", f"back_{side}_knee"), (f"back_{side}_knee", f"back_{side}_paw"),
              ("shoulder", f"front_{side}_thai"), (f"front_{side}_thai", f"front_{side}_knee"), (f"front_{side}_knee", f"front_{side}_paw")]
edges = [(a, b) for a, b in edges if a in pts and b in pts]
joints = sorted({j for e in edges for j in e})
print("joints:", joints)

cap = cv2.VideoCapture(video)
W = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH)); H = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
fps = cap.get(cv2.CAP_PROP_FPS)

body = [j for j in joints if j != "tail_end"]
X = np.stack([pts[j][0] for j in body]); Y = np.stack([pts[j][1] for j in body])
pad_x, pad_y = 0.05 * W, 0.07 * H
bx0 = gaussian_filter1d(X.min(0) - pad_x, 10, mode="nearest")
by0 = gaussian_filter1d(Y.min(0) - pad_y, 10, mode="nearest")
bx1 = gaussian_filter1d(X.max(0) + pad_x, 10, mode="nearest")
by1 = gaussian_filter1d(Y.max(0) + pad_y * 0.6, 10, mode="nearest")
bx0 = np.clip(bx0, 4, W - 4); bx1 = np.clip(bx1, 4, W - 4)
by0 = np.clip(by0, 40, H - 4); by1 = np.clip(by1, 4, H - 4)

SWISH = [(17.8, 21.2), (24.0, 26.0)]
# Page palette: gold accent, parchment joints, night ink; the tail-swish alert in the page's rust.
GOLD = (224, 163, 92); GOLD_LINE = (224, 163, 92); RUST = (214, 96, 72); INK = (18, 13, 8)
S = 2
font = ImageFont.truetype("C:/Windows/Fonts/consolab.ttf", 18 * S)

def chip(d, xy, text, color, anchor="lt"):
    x, y = xy
    tw = d.textlength(text, font=font); th = 18 * S; px, py = 7 * S, 4 * S
    if anchor == "rt": x -= tw + 2 * px
    if anchor == "lb": y -= th + 2 * py
    d.rectangle([x, y, x + tw + 2 * px, y + th + 2 * py], fill=INK + (215,))
    d.rectangle([x, y, x + 3 * S, y + th + 2 * py], fill=color + (255,))
    d.text((x + px + 2 * S, y + py), text, font=font, fill=color + (255,))

PREVIEW = {60, 200, 340, 480}
i = 0
while True:
    ok, frame = cap.read()
    if not ok or i >= N: break
    if preview_only and i not in PREVIEW:
        i += 1; continue
    t = i / fps
    base = Image.fromarray(cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)).convert("RGBA")
    ov = Image.new("RGBA", (W * S, H * S), (0, 0, 0, 0)); d = ImageDraw.Draw(ov)
    x0, y0, x1, y1 = bx0[i] * S, by0[i] * S, bx1[i] * S, by1[i] * S
    d.rectangle([x0, y0, x1, y1], outline=GOLD + (200,), width=2 * S)
    chip(d, (x0, y0 - S), "HORSE ID 01", GOLD, anchor="lb")
    for a, b in edges:
        d.line([(pts[a][0][i] * S, pts[a][1][i] * S), (pts[b][0][i] * S, pts[b][1][i] * S)], fill=GOLD_LINE + (235,), width=int(3.5 * S))
    for j in joints:
        r = (5.6 if j in ("eye", "muzzle") else 4.8) * S
        cx, cy = pts[j][0][i] * S, pts[j][1][i] * S
        d.ellipse([cx - r - S, cy - r - S, cx + r + S, cy + r + S], fill=INK + (230,))
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(245, 239, 218, 255))
    chip(d, (W * S - 16 * S, 14 * S), "HCS ANALYSING", GOLD, anchor="rt")
    swish = any(a <= t < b for a, b in SWISH)
    yb = H * S - 16 * S
    chip(d, (16 * S, yb), "TAIL SWISHING" if swish else "TAIL AT REST", RUST if swish else GOLD, anchor="lb")
    chip(d, (16 * S, yb - 40 * S), "POSTURE STANDING", GOLD, anchor="lb")
    img = Image.alpha_composite(base, ov.resize((W, H), Image.LANCZOS)).convert("RGB")
    if preview_only:
        img.save(f"{out}/p{i:04d}.jpg", quality=88)
    else:
        img.save(f"{out}/frames/{i:04d}.png", compress_level=1)
    i += 1

# jitter report: median frame-to-frame step of drawn joints
steps = {j: round(float(np.median(np.hypot(np.diff(pts[j][0]), np.diff(pts[j][1])))), 2) for j in joints}
print("median step px:", steps)
print("frames:", i, "fps:", fps)
