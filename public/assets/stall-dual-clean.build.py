"""Erase the burned-in DVR timestamp and "Camera 01" label from the stall-dual clips.

usage: python clean.py <assets_dir> <out_dir>
The text mask comes from the raw clip and is applied to both clips, so they stay identical
outside the overlay. Output keeps the frame count and rate so DualView's lockstep holds.
"""
import sys, subprocess
import numpy as np, cv2, imageio_ffmpeg

src, out = sys.argv[1:3]
FPS = "679659/29654"
TS = (0, 28, 380, 74)       # x0, y0, x1, y1: timestamp, top left
CAM = (915, 632, 1085, 676)  # "Camera 01", bottom right

def frames(path):
    c = cv2.VideoCapture(path); fs = []
    while True:
        ok, f = c.read()
        if not ok: return fs
        fs.append(f)

raw = frames(f"{src}/stall-dual-raw.mp4"); hcs = frames(f"{src}/stall-dual-hcs.mp4")
assert len(raw) == len(hcs) == 591, (len(raw), len(hcs))
H, W = raw[0].shape[:2]

gray = np.stack([cv2.cvtColor(f, cv2.COLOR_BGR2GRAY) for f in raw])
bright = gray > 190
dim = gray > 160  # the colon dots are fainter; the wall behind the timestamp stays under this
# static text: bright in most frames
static = bright.mean(0) > 0.6
k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9))

def region(r):
    m = np.zeros((H, W), bool); m[r[1]:r[3], r[0]:r[2]] = True; return m
ts_r, cam_r = region(TS), region(CAM)

def mask_for(t):
    m = np.zeros((H, W), np.uint8)
    text = ((dim[t] | static) & ts_r).astype(np.uint8)  # timestamp digits change, so per frame too
    near = cv2.dilate(text, np.ones((25, 25), np.uint8)) > 0
    m[(text > 0) | (near & ts_r & (gray[t] > 100))] = 255  # plus compression ringing beside the glyphs
    m[static & cam_r] = 255
    return cv2.dilate(m, k)

def enc(path):
    return subprocess.Popen([imageio_ffmpeg.get_ffmpeg_exe(), "-y", "-loglevel", "error",
        "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{W}x{H}", "-r", FPS, "-i", "-",
        "-c:v", "libx264", "-profile:v", "high", "-crf", "22", "-preset", "slow",
        "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an", path], stdin=subprocess.PIPE)

pr, ph = enc(f"{out}/stall-dual-raw.mp4"), enc(f"{out}/stall-dual-hcs.mp4")
for t in range(len(raw)):
    m = mask_for(t)
    r = cv2.inpaint(raw[t], m, 7, cv2.INPAINT_TELEA)
    # The HCS overlay was drawn on the raw frames, so under the mask take the cleaned raw
    # pixels and keep only the orange overlay (box line) from the HCS frame.
    diff = np.abs(hcs[t].astype(int) - raw[t].astype(int)).max(2)
    sat = cv2.cvtColor(hcs[t], cv2.COLOR_BGR2HSV)[..., 1]
    overlay = (diff > 35) & (sat > 50)  # changed by the overlay and orange, not white text
    h = hcs[t].copy()
    sel = (m > 0) & ~overlay
    h[sel] = r[sel]
    pr.stdin.write(r.tobytes()); ph.stdin.write(h.tobytes())
    if t == 0:
        cv2.imwrite(f"{out}/stall-dual-raw-poster.jpg", r, [cv2.IMWRITE_JPEG_QUALITY, 72])
        cv2.imwrite(f"{out}/stall-dual-hcs-poster.jpg", h, [cv2.IMWRITE_JPEG_QUALITY, 72])
        cv2.imwrite(f"{out}/mask0.png", m)
    if t == 200:
        cv2.imwrite(f"{out}/check-raw-200.png", r); cv2.imwrite(f"{out}/check-hcs-200.png", h)
for p in (pr, ph):
    p.stdin.close(); p.wait()
print("done")
