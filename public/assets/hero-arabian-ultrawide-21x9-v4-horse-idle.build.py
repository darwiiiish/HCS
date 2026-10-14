"""Kling idle clip -> RGBA frames on the 1916x821 hero canvas + clean plate.

alpha(t) = existing cutout alpha where the frame matches frame 0,
           YOLO horse mask (eroded, feathered) where something moved.
"""
import subprocess, numpy as np, cv2
from pathlib import Path
from ultralytics import YOLO

S = Path(__file__).parent
SITE = Path("E:/hcs-yolo/site/public/assets")
X0, W, H = 200, 1460, 821            # crop placed in 1916x821 plate
CW, CH = 1916, 822                   # even height for yuva420p; extra row transparent
FRAMES = S / "rgba"; FRAMES.mkdir(exist_ok=True)

plate = cv2.imread(str(SITE / "hero-arabian-ultrawide-21x9-v4.png"))
cut = cv2.imread(str(SITE / "hero-arabian-ultrawide-21x9-v4-horse.png"), cv2.IMREAD_UNCHANGED)
a0 = cut[:, X0:X0 + W, 3].astype(np.float32) / 255

CLIPS = ["horse-idle-kling3.mp4", "horse-head-kling3.mp4"]  # played in order, each starts and ends on frame 0
K = 8
frames = []
for clip in CLIPS:
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(S / clip),
                          "-f", "rawvideo", "-pix_fmt", "bgr24", "-"], capture_output=True).stdout
    vid = np.frombuffer(raw, np.uint8).reshape(-1, 720, 1280, 3)
    part = [cv2.resize(f, (W, H), interpolation=cv2.INTER_LANCZOS4) for f in vid]
    ref = frames[0] if frames else part[0]
    # Ease each clip's head and tail onto the shared frame 0 so the joins don't jump.
    for i in range(K):
        t = (i + 1) / (K + 1)
        part[-K + i] = cv2.addWeighted(part[-K + i], 1 - t, ref, t, 0)
        if frames:
            part[K - 1 - i] = cv2.addWeighted(part[K - 1 - i], 1 - t, ref, t, 0)
    frames += part[1:] if frames else part
n = len(frames)

model = YOLO("E:/hcs-yolo/yolo11m-seg.pt")
g0 = cv2.GaussianBlur(cv2.cvtColor(frames[0], cv2.COLOR_BGR2GRAY).astype(np.float32), (0, 0), 2)
ker = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))
alphas = []
for i, f in enumerate(frames):
    g = cv2.GaussianBlur(cv2.cvtColor(f, cv2.COLOR_BGR2GRAY).astype(np.float32), (0, 0), 2)
    motion = (np.abs(g - g0) > 6).astype(np.uint8)
    motion = cv2.dilate(cv2.morphologyEx(motion, cv2.MORPH_OPEN, ker), np.ones((25, 25), np.uint8))
    motion = cv2.GaussianBlur(motion.astype(np.float32), (0, 0), 6)
    r = model.predict(f, classes=[17], retina_masks=True, verbose=False)[0]
    if r.masks is None:
        ym = a0
    else:
        ym = (r.masks.data[r.boxes.conf.argmax()].cpu().numpy() > 0.5).astype(np.uint8)
        ym = cv2.resize(ym, (W, H), interpolation=cv2.INTER_NEAREST)
        ym = cv2.erode(ym, ker, iterations=1)
        ym = cv2.GaussianBlur(ym.astype(np.float32), (0, 0), 1.6)
    a = a0 * (1 - motion) + ym * motion
    alphas.append(np.clip(a, 0, 1))

# Clean plate: where the plate horse was but the clip shows background, take the clip's background.
bg_sum = np.zeros((H, W, 3), np.float32); bg_w = np.zeros((H, W), np.float32)
for f, a in zip(frames, alphas):
    w = np.clip(1 - a * 1.5, 0, 1) * a0  # only inside old silhouette
    bg_sum += f.astype(np.float32) * w[..., None]; bg_w += w
reveal = np.clip(bg_w / 3, 0, 1)  # needs a few frames of evidence
bg = bg_sum / np.maximum(bg_w, 1e-3)[..., None]
clean = plate.astype(np.float32).copy()
region = clean[:, X0:X0 + W]
clean[:, X0:X0 + W] = region * (1 - reveal[..., None]) + bg * reveal[..., None]
cv2.imwrite(str(S / "hero-clean-plate.png"), clean.astype(np.uint8))

for i, (f, a) in enumerate(zip(frames, alphas)):
    out = np.zeros((CH, CW, 4), np.uint8)
    out[:H, X0:X0 + W, :3] = f
    out[:H, X0:X0 + W, 3] = (a * 255).astype(np.uint8)
    cv2.imwrite(str(FRAMES / f"{i:04d}.png"), out)
print("frames", n, "reveal px", int((reveal > 0.5).sum()))
