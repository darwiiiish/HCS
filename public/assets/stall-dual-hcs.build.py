"""Burn a temporally consistent HCS overlay into the raw stall clip.

usage: python render_overlay.py <dlc.h5> <raw.mp4> <out_dir>
Writes <out_dir>/frames/%04d.png (encode with ffmpeg afterwards) and <out_dir>/preview.jpg.
"""
import sys, os
import numpy as np
import pandas as pd
import cv2
from scipy.ndimage import gaussian_filter1d, median_filter
from PIL import Image, ImageDraw, ImageFont

h5, video, out = sys.argv[1:4]
os.makedirs(out + "/frames", exist_ok=True)

df = pd.read_hdf(h5)
cols = df.columns
scorer = cols.levels[0][0]
lvl = cols.names
bp_level = "bodyparts"
bodyparts = list(dict.fromkeys(cols.get_level_values(bp_level)))

def track(bp):
    sub = df.xs(bp, level=bp_level, axis=1)
    x = sub.xs("x", level="coords", axis=1).iloc[:, 0].to_numpy(float)
    y = sub.xs("y", level="coords", axis=1).iloc[:, 0].to_numpy(float)
    p = sub.xs("likelihood", level="coords", axis=1).iloc[:, 0].to_numpy(float)
    return x, y, p

N = len(df)
CONF = 0.35
raw = {bp: track(bp) for bp in bodyparts}
vis = {bp: float(np.mean(raw[bp][2] > CONF)) for bp in bodyparts}
print("visibility:", {k: round(v, 2) for k, v in sorted(vis.items(), key=lambda kv: -kv[1])})

def clean(x, y, p):
    x = x.copy(); y = y.copy()
    bad = (p <= CONF) | ~np.isfinite(x) | ~np.isfinite(y)
    x[bad] = np.nan; y[bad] = np.nan
    # outlier rejection against a rolling median of the good samples
    for arr in (x, y):
        s = pd.Series(arr)
        med = s.interpolate(limit_direction="both").rolling(15, center=True, min_periods=1).median()
        dev = (s - med).abs()
        arr[(dev > 25).to_numpy()] = np.nan
    def fill(a):
        return pd.Series(a).interpolate(limit_direction="both").to_numpy()
    x = fill(x); y = fill(y)
    x = gaussian_filter1d(median_filter(x, 7, mode="nearest"), 2.2, mode="nearest")
    y = gaussian_filter1d(median_filter(y, 7, mode="nearest"), 2.2, mode="nearest")
    return x, y

KEEP_MIN = 0.6
kept = {bp for bp in bodyparts if vis[bp] >= KEEP_MIN}
pts = {bp: clean(*raw[bp]) for bp in kept}
print("kept:", sorted(kept))

# Skeleton over the joints that survived. Edges with a missing end are dropped for the
# whole clip, so the drawing never changes shape from frame to frame.
spine = ["tail_base", "back_end", "back_middle", "back_base", "neck_base", "neck_end"]
edges = list(zip(spine, spine[1:]))
edges += [("tail_base", "tail_end")]
for side in ("left", "right"):
    edges += [("back_end", f"back_{side}_thai"), (f"back_{side}_thai", f"back_{side}_knee"), (f"back_{side}_knee", f"back_{side}_paw")]
    edges += [("back_base", f"front_{side}_thai"), (f"front_{side}_thai", f"front_{side}_knee"), (f"front_{side}_knee", f"front_{side}_paw")]
    edges += [("back_middle", f"body_middle_{side}")]
# Bridge over spine joints that were dropped so the chain stays connected.
def resolve(edges):
    alive = [b for b in spine if b in kept]
    out = [(a, b) for a, b in edges if a in kept and b in kept and not (a in spine and b in spine)]
    out += list(zip(alive, alive[1:]))
    # limbs whose anchor is gone attach to the nearest surviving spine joint
    for a, b in edges:
        if a in spine and a not in kept and b in kept and b not in spine and alive:
            anchor = min(alive, key=lambda s: np.nanmean(np.hypot(pts[s][0] - pts[b][0], pts[s][1] - pts[b][1])))
            out.append((anchor, b))
    return list(dict.fromkeys(out))
edges = resolve(edges)
joints = sorted({j for e in edges for j in e})
print("edges:", edges)

cap = cv2.VideoCapture(video)
W = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH)); H = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
fps = cap.get(cv2.CAP_PROP_FPS)

# Box: bounds of the body joints (tail tip excluded, it swings), padded, smoothed hard.
body = [j for j in joints if j != "tail_end"]
X = np.stack([pts[j][0] for j in body]); Y = np.stack([pts[j][1] for j in body])
pad_x, pad_y = 0.06 * W, 0.07 * H
bx0 = gaussian_filter1d(X.min(0) - pad_x, 8, mode="nearest")
by0 = gaussian_filter1d(Y.min(0) - pad_y, 8, mode="nearest")
bx1 = gaussian_filter1d(X.max(0) + pad_x, 8, mode="nearest")
by1 = gaussian_filter1d(Y.max(0) + pad_y * 0.6, 8, mode="nearest")
bx0 = np.clip(bx0, 4, W - 4); bx1 = np.clip(bx1, 4, W - 4)
by0 = np.clip(by0, 40, H - 4); by1 = np.clip(by1, 4, H - 4)

SWISH = [(17.8, 21.2), (24.0, 26.0)]

GREEN = (118, 214, 147)
GREEN_DIM = (92, 190, 122)
AMBER = (228, 160, 82)
INK = (16, 22, 18)
S = 2  # supersample for clean anti-aliased lines
font_path = "C:/Windows/Fonts/consolab.ttf"
font = ImageFont.truetype(font_path, 18 * S)

def chip(d, xy, text, color, anchor="lt"):
    x, y = xy
    tw = d.textlength(text, font=font)
    th = 18 * S
    px, py = 7 * S, 4 * S
    if anchor == "rt": x -= tw + 2 * px
    if anchor == "lb": y -= th + 2 * py
    d.rectangle([x, y, x + tw + 2 * px, y + th + 2 * py], fill=INK + (215,))
    d.rectangle([x, y, x + 3 * S, y + th + 2 * py], fill=color + (255,))
    d.text((x + px + 2 * S, y + py), text, font=font, fill=color + (255,))
    return y + th + 2 * py

i = 0
while True:
    ok, frame = cap.read()
    if not ok or i >= N:
        break
    t = i / fps
    base = Image.fromarray(cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)).convert("RGBA")
    ov = Image.new("RGBA", (W * S, H * S), (0, 0, 0, 0))
    d = ImageDraw.Draw(ov)
    # box
    x0, y0, x1, y1 = (bx0[i] * S, by0[i] * S, bx1[i] * S, by1[i] * S)
    d.rectangle([x0, y0, x1, y1], outline=GREEN + (200,), width=2 * S)
    chip(d, (x0, y0 - 1 * S), "HORSE ID 01", GREEN, anchor="lb")
    # skeleton
    for a, b in edges:
        d.line([(pts[a][0][i] * S, pts[a][1][i] * S), (pts[b][0][i] * S, pts[b][1][i] * S)], fill=GREEN_DIM + (235,), width=int(3.5 * S))
    r = 4.8 * S
    for j in joints:
        cx, cy = pts[j][0][i] * S, pts[j][1][i] * S
        d.ellipse([cx - r - S, cy - r - S, cx + r + S, cy + r + S], fill=INK + (230,))
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(245, 245, 240, 255))
    # status chips
    chip(d, (W * S - 16 * S, 14 * S), "HCS ANALYSING", GREEN, anchor="rt")
    swish = any(a <= t < b for a, b in SWISH)
    yb = H * S - 16 * S
    chip(d, (16 * S, yb), "TAIL SWISHING" if swish else "TAIL AT REST", AMBER if swish else GREEN, anchor="lb")
    chip(d, (16 * S, yb - 40 * S), "POSTURE STANDING", GREEN, anchor="lb")
    ov = ov.resize((W, H), Image.LANCZOS)
    img = Image.alpha_composite(base, ov).convert("RGB")
    img.save(f"{out}/frames/{i:04d}.png", compress_level=1)
    if i == 140:
        img.save(f"{out}/preview.jpg", quality=90)
    i += 1
print("frames:", i, "fps:", fps)
