"""The YOLO pipeline: watches stall cameras and posts what the horse is doing.

One thread per camera reads the video (through the media relay), runs the
model about once a second, and posts to the API
(backend/docs/vision-ingest.md):
  - `posture`: whenever the horse's posture (standing / lying down) changes;
  - `feed` / `drink`: each spell of the horse's head in a feeder or waterer
    area an admin drew over the camera's picture (fetched from the API);
  - `away`: each spell of the horse out of its stall (no horse in view),
    with a clip of it leaving and another of it coming back;
  - `care`: each visit of a person to the stall;
  - a heartbeat with what the camera sees right now, for the admin website;
  - a "sight" for every frame analysed: every box the model found and the
    settled status, which the admin website draws over the live video.

Every detection also gets a short video clip, from a few seconds before it
to a few seconds after: the camera is copied nonstop into a rolling buffer
of short segments, the clip is cut from them once the detection is over,
and attached to it afterwards (POST /ingest/clips).

    python worker.py                      # cameras from the API, and CAMERAS (see README.md)
    python worker.py --test clip.mp4      # one video file, prints what it sees, posts nothing
"""
import argparse
import http.client
import json
import logging
import math
import os
import re
import subprocess
import tempfile
import threading
import time
import urllib.error
import urllib.request
from collections import deque
from dataclasses import dataclass, field, replace
from datetime import datetime, timezone
from pathlib import Path

os.environ.setdefault("OPENCV_FFMPEG_CAPTURE_OPTIONS", "rtsp_transport;tcp")
import cv2  # noqa: E402
import numpy as np  # noqa: E402
import openvino as ov  # noqa: E402

HERE = Path(__file__).resolve().parent
API_URL = os.environ.get("API_URL", "http://api:3000").rstrip("/")
RELAY_RTSP = os.environ.get("RELAY_RTSP", "rtsp://yolo:{key}@media:8554/cam-{camera_id}")
MODEL = os.environ.get("MODEL", str(HERE / "models/posture4-night-ir81-20261104/blend_epoch1_50.xml"))
FPS = float(os.environ.get("FPS", "1"))                  # frames analysed per second, per camera
CONF = float(os.environ.get("CONF", "0.35"))             # lowest box confidence that counts
CONFIRM = int(os.environ.get("CONFIRM", "3"))            # samples in a row before a change is believed
VISIT_CONFIRM = int(os.environ.get("VISIT_CONFIRM", "2"))  # samples in a row with a person that start a visit
VISIT_GAP = float(os.environ.get("VISIT_GAP", "60"))     # seconds without a person that end a stall visit
VISIT_MIN = float(os.environ.get("VISIT_MIN", "3"))      # shortest stall visit that counts as care (posted once it is this long)
SIGHTS = os.environ.get("SIGHTS", "1") == "1"            # post every frame's boxes, for the live overlay
ZONE_CONFIRM = int(os.environ.get("ZONE_CONFIRM", "3"))  # samples of the head in a zone that start eating/drinking
ZONE_GAP = float(os.environ.get("ZONE_GAP", "20"))       # seconds out of the zone that end it
ZONE_MIN = float(os.environ.get("ZONE_MIN", "30"))       # shortest spell that counts (the API drops shorter ones too)
AWAY_AFTER = float(os.environ.get("AWAY_AFTER", "120"))  # seconds with no horse in view before it is out
AWAY_BACK = float(os.environ.get("AWAY_BACK", "10"))     # seconds of horse in view that bring it back
MOVE_STEP = float(os.environ.get("MOVE_STEP", "0.02"))   # frame widths a second the horse's box travels when it walks
MOVE_GAP = float(os.environ.get("MOVE_GAP", "30"))       # seconds standing still that end a spell of movement
MOVE_MIN = float(os.environ.get("MOVE_MIN", "20"))       # shortest spell of movement that counts
RECORDINGS = Path(os.environ.get("RECORDINGS_DIR", "/recordings"))
RECORD = os.environ.get("RECORD", "1") == "1"            # keep a video clip of each detection
CLIP_KINDS = set(os.environ.get("CLIP_KINDS", "posture,feed,drink,away,care").split(","))
CLIP_BEFORE = float(os.environ.get("CLIP_BEFORE", "5"))  # seconds of video before a detection starts
CLIP_AFTER = float(os.environ.get("CLIP_AFTER", "5"))    # and after it ends
POSTURE_CLIP = float(os.environ.get("POSTURE_CLIP", "30"))  # seconds kept after a posture change
AWAY_CLIP = float(os.environ.get("AWAY_CLIP", "15"))     # seconds of the horse walking out, and of it walking back in
CLIP_MAX = float(os.environ.get("RECORD_MAX", "600"))    # longest clip: a longer spell keeps its start
CARE_CLIP_MAX = float(os.environ.get("CARE_RECORD_MAX", "2700"))  # a groom's visit: entry to exit, up to 45 min
SEGMENT = int(os.environ.get("SEGMENT_SECONDS", "10"))   # length of the buffer's pieces
STALL = float(os.environ.get("BUFFER_STALL_SECONDS", str(max(60, 4 * SEGMENT))))  # no new piece for this long: the capture is restarted
# How a finished clip is saved. The buffer copies the camera's stream as it is, but a clip is
# written smaller: a 720p stream at 1.2 Mbps is ~9 MB a minute, which is far too much to keep
# for hundreds of horses for weeks, and a horse is as easy to read at 480p and 12 frames a second.
RECORD_HEIGHT = int(os.environ.get("RECORD_HEIGHT", "480"))  # tallest picture kept (never enlarged); 0 = copy the camera's stream untouched
RECORD_FPS = float(os.environ.get("RECORD_FPS", "12"))       # most frames a second kept (a slower camera is left as it is)
RECORD_CRF = int(os.environ.get("RECORD_CRF", "30"))         # x264 quality: higher is smaller and softer
RECORD_PRESET = os.environ.get("RECORD_PRESET", "veryfast")  # x264 speed: slower is smaller but takes more CPU
KEEP_DAYS = float(os.environ.get("RECORDINGS_KEEP_DAYS", "30"))
# How far back the buffer reaches: the longest clip, with room to spare for
# spells confirmed late (AWAY_AFTER) and pieces still being written.
BUFFER_SECONDS = max(CLIP_MAX, CARE_CLIP_MAX) + CLIP_BEFORE + CLIP_AFTER + AWAY_AFTER + 4 * SEGMENT
BATCH_SECONDS = float(os.environ.get("BATCH_SECONDS", "15"))
HEARTBEAT_SECONDS = float(os.environ.get("HEARTBEAT_SECONDS", "60"))
CONFIG_SECONDS = float(os.environ.get("CONFIG_SECONDS", "60"))
# With VISION_TOKEN, every camera given a YOLO key in the admin website is watched (GET /vision/cameras),
# read again every CAMERAS_SECONDS: no CAMERAS to keep up to date by hand.
VISION_TOKEN = os.environ.get("VISION_TOKEN", "")
CAMERAS_SECONDS = float(os.environ.get("CAMERAS_SECONDS", "60"))
OV_THREADS = int(os.environ.get("OV_THREADS", "0"))      # 0 = OpenVINO decides
# LATENCY: measured on one core with hyperthreading (the server's t3), THROUGHPUT ran the
# same number of frames a second for twice the CPU, so it stays LATENCY.
OV_HINT = os.environ.get("OV_HINT", "LATENCY")
# Decode only the camera's keyframes (about one a second on most cameras) instead of every
# frame: the model looks at about one a second anyway, and decoding the rest was most of
# the cost of reading a camera. 0 decodes every frame (for a camera with keyframes far apart).
KEYFRAMES_ONLY = os.environ.get("KEYFRAMES_ONLY", "1") == "1"
# A camera whose keyframes come further apart than this (seconds) is read frame by frame
# instead, thinned to 2 a second: keyframes alone would leave the model too few frames.
KEYFRAME_GAP_MAX = float(os.environ.get("KEYFRAME_GAP_MAX", "2.5"))
# Skip the model while the picture stands still: the last frame's result holds, with the new
# time. A change in more than MOTION of the picture runs it again at once, and it runs at
# least every STILL_MAX seconds whatever happens. MOTION=0 runs the model on every sample.
MOTION = float(os.environ.get("MOTION", "0.003"))       # share of the picture that must change
MOTION_LEVEL = int(os.environ.get("MOTION_LEVEL", "12"))  # how much a pixel must change (0-255) to count
STILL_MAX = float(os.environ.get("STILL_MAX", "10"))    # longest a result is reused, in seconds

# Model classes: 0 standing, 1 lying, 2 person, 3 head.
POSTURES = {0: "standing", 1: "lying_down"}
CLASS_NAMES = {0: "standing", 1: "lying_down", 2: "person", 3: "head"}
PERSON, HEAD = 2, 3
VISIT_TASK = "Stall visit"
MOVE_NAME = "Stall Movement"

log = logging.getLogger("vision")


def utc_iso(ts: float) -> str:
    return datetime.fromtimestamp(ts, timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")


@dataclass
class Sight:
    """What one frame shows."""
    posture: str | None = None      # the surest standing/lying box
    conf: float = 0.0
    person: bool = False
    heads: list = field(default_factory=list)  # (x, y) centres of horse heads, 0-1 of the frame
    box: tuple | None = None        # the posture box, (x1, y1, x2, y2) 0-1 of the frame
    boxes: list = field(default_factory=list)  # every box: (class name, score, (x1, y1, x2, y2) 0-1)

    @property
    def horse(self) -> bool:
        return self.posture is not None


class PostureModel:
    """The posture4-person-edits YOLO26s, exported to OpenVINO at 384x640 (NMS-free)."""

    def __init__(self, path: str):
        config = {"PERFORMANCE_HINT": OV_HINT}
        if OV_THREADS:
            config["INFERENCE_NUM_THREADS"] = OV_THREADS
        core = ov.Core()
        model = core.read_model(path)
        _, _, self.h, self.w = model.inputs[0].shape
        # The model takes the letterboxed frame as it is (8-bit BGR, height x width x 3) and
        # converts it itself, faster than numpy did: to RGB, to floats 0-1, channels first.
        ppp = ov.preprocess.PrePostProcessor(model)
        ppp.input().tensor().set_element_type(ov.Type.u8).set_layout(ov.Layout("NHWC")) \
            .set_color_format(ov.preprocess.ColorFormat.BGR)
        ppp.input().model().set_layout(ov.Layout("NCHW"))
        ppp.input().preprocess().convert_element_type(ov.Type.f32) \
            .convert_color(ov.preprocess.ColorFormat.RGB).scale(255.0)
        self.compiled = core.compile_model(ppp.build(), "CPU", config)

    def request(self):
        """One per thread: an infer request is not safe to share."""
        return self.compiled.create_infer_request()

    def detect(self, request, frame: np.ndarray) -> Sight:
        fh, fw = frame.shape[:2]
        r = min(self.h / fh, self.w / fw)
        nh, nw = round(fh * r), round(fw * r)
        canvas = np.full((self.h, self.w, 3), 114, np.uint8)
        top, left = (self.h - nh) // 2, (self.w - nw) // 2
        canvas[top:top + nh, left:left + nw] = (
            frame if (nh, nw) == (fh, fw) else cv2.resize(frame, (nw, nh), interpolation=cv2.INTER_LINEAR))
        dets = request.infer({0: canvas[None]})[0][0]  # (300, 6): x1 y1 x2 y2 score class, in input pixels
        # Boxes back to fractions of the frame, undoing the letterbox.
        return best_of(dets, lambda px, py: ((px - left) / nw, (py - top) / nh))


def best_of(dets: np.ndarray, to_frame=lambda x, y: (x, y)) -> Sight:
    """From the model's (n, 6) boxes at or above CONF: the most confident
    standing/lying box, whether a person is seen, and where the heads are."""
    sight = Sight()
    for x1, y1, x2, y2, score, cls in dets:
        if score < CONF:
            continue
        cls = int(cls)
        if cls in CLASS_NAMES:
            (fx1, fy1), (fx2, fy2) = to_frame(x1, y1), to_frame(x2, y2)
            sight.boxes.append((CLASS_NAMES[cls], float(score),
                                tuple(min(1.0, max(0.0, float(v))) for v in (fx1, fy1, fx2, fy2))))
        if cls == PERSON:
            sight.person = True
        elif cls == HEAD:
            sight.heads.append(to_frame((x1 + x2) / 2, (y1 + y2) / 2))
        elif cls in POSTURES and score > sight.conf:
            sight.posture, sight.conf = POSTURES[cls], float(score)
            sight.box = (*to_frame(x1, y1), *to_frame(x2, y2))
    return sight


class Stillness:
    """Says whether a frame is worth running the model on: whether it differs from the
    last one the model saw (more than MOTION of a small, blurred grey copy changed by
    more than MOTION_LEVEL), or that result is STILL_MAX seconds old. A horse standing
    or lying still, or an empty stall, then costs almost nothing. Recheck every
    sample after seeing a person so cached detections cannot confirm or extend a visit."""

    def __init__(self):
        self.ref, self.at = None, 0.0

    def changed(self, frame: np.ndarray, ts: float, *, person_seen: bool = False) -> bool:
        if MOTION <= 0:
            return True
        small = cv2.GaussianBlur(cv2.cvtColor(
            cv2.resize(frame, (160, 96), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY), (5, 5), 0)
        if (person_seen or self.ref is None or ts - self.at >= STILL_MAX or abs(ts - self.at) > 3600
                or np.count_nonzero(cv2.absdiff(small, self.ref) > MOTION_LEVEL) > MOTION * small.size):
            self.ref, self.at = small, ts
            return True
        return False


SAMPLES: dict[str, int] = {}  # samples seen per camera, model run or not (for the benchmark)


class Debounce:
    """Believes a new posture only after CONFIRM samples in a row agree."""

    def __init__(self):
        self.current, self.conf, self.current_since = None, 0.0, None
        self.candidate, self.since, self.confs = None, 0.0, []

    def update(self, ts: float, posture: str | None, conf: float):
        """Returns (posture, startedAt, confidence) when the posture changes."""
        if posture is None:  # horse not seen: no evidence either way
            return None
        if posture != self.candidate:
            self.candidate, self.since, self.confs = posture, ts, []
        self.confs.append(conf)
        if posture != self.current and len(self.confs) >= CONFIRM:
            self.current, self.conf = posture, float(np.mean(self.confs))
            self.current_since = self.since
            return posture, self.since, self.conf
        return None


class Sessions:
    """Turns a yes/no seen every sample into spells of "yes".

    A spell starts once [confirm] samples in a row say yes (from the first of
    them), and ends when none has for [gap] seconds (at the last yes). Only a
    spell lasting [minimum] seconds or more counts.
    """

    def __init__(self, confirm: int, gap: float, minimum: float):
        self.confirm, self.gap, self.minimum = confirm, gap, minimum
        self.streak, self.first = 0, 0.0
        self.start, self.last = None, 0.0

    @property
    def present(self) -> bool:
        return self.start is not None

    def update(self, ts: float, yes: bool):
        """Returns (start, end) when a spell that counts has ended."""
        if yes:
            if self.start is None:
                if self.streak == 0:
                    self.first = ts
                self.streak += 1
                if self.streak >= self.confirm:
                    self.start = self.first
            self.last = ts
            return None
        self.streak = 0
        if self.start is not None and ts - self.last >= self.gap:
            start, end, self.start = self.start, self.last, None
            if end - start >= self.minimum:
                return start, end
        return None


class Visits(Sessions):
    """A person in the stall: a visit, once seen VISIT_CONFIRM samples in a row,
    lasting until nobody is seen for VISIT_GAP; it counts from VISIT_MIN on,
    so someone passing the door does not. It is posted as soon as it counts,
    so the admin website lists it while it runs, and again with its real end
    once it is over (the same externalId: the API moves the end)."""

    def __init__(self):
        # Fewer than CONFIRM: the model finds a person in only about half the
        # frames that show one, and VISIT_MIN already keeps out the passer-by.
        super().__init__(VISIT_CONFIRM, VISIT_GAP, VISIT_MIN)
        self.posted = False  # the running visit has been posted

    def counts(self) -> bool:
        """The running visit is long enough to count."""
        return self.start is not None and self.last - self.start >= self.minimum


class Away(Sessions):
    """The horse out of its stall: no horse in view for AWAY_AFTER seconds
    starts it; the horse back in view for AWAY_BACK seconds ends it."""

    def __init__(self):
        super().__init__(max(1, round(AWAY_AFTER * FPS)), AWAY_BACK, AWAY_AFTER)


class Moving(Sessions):
    """The horse walking about its stall: the centre of its box travelling
    MOVE_STEP of the frame a second or more while it stands, for MOVE_MIN
    seconds or longer, until it has kept still for MOVE_GAP."""

    def __init__(self):
        super().__init__(2, MOVE_GAP, MOVE_MIN)
        self.was = None  # (ts, centre) of the last standing sample

    def moved(self, ts: float, sight: Sight) -> bool:
        """Whether the horse has walked since the sample before this one."""
        if sight.posture != "standing" or sight.box is None:
            self.was = None
            return False
        x1, y1, x2, y2 = sight.box
        centre = ((x1 + x2) / 2, (y1 + y2) / 2)
        was, self.was = self.was, (ts, centre)
        if was is None or not 0 < ts - was[0] <= 3:  # a frame lost for long says nothing about the walk
            return False
        return math.dist(centre, was[1]) / (ts - was[0]) >= MOVE_STEP


@dataclass
class Zone:
    """A feeder or waterer, as an admin drew it: fractions of the picture."""
    id: str
    kind: str      # "feed" | "water"
    label: str
    x: float
    y: float
    w: float
    h: float
    rate: float    # kg or litres a minute

    def holds(self, point) -> bool:
        px, py = point
        return self.x <= px <= self.x + self.w and self.y <= py <= self.y + self.h

    def event(self, name: str, start: float, end: float) -> dict:
        """The feed or drink detection for a spell of the head in this zone."""
        amount = max(0.01, round((end - start) / 60 * self.rate, 2))
        data = ({"litres": amount} if self.kind == "water"
                else {"name": self.label, "kilograms": amount})
        return {"kind": self.event_kind,
                "startedAt": utc_iso(start), "endedAt": utc_iso(end),
                "externalId": self.external_id(name, start), "data": data}

    @property
    def event_kind(self) -> str:
        return "drink" if self.kind == "water" else "feed"

    def external_id(self, name: str, start: float) -> str:
        return f"{name}-{int(start)}-{self.id}"


class Zones:
    """The camera's zones and a spell tracker for each, kept when unchanged."""

    def __init__(self):
        self.zones: dict[str, tuple[Zone, Sessions]] = {}

    def set(self, zones: list[dict]):
        fresh = {}
        for z in zones:
            zone = Zone(**{k: z[k] for k in Zone.__dataclass_fields__})
            kept = self.zones.get(zone.id)
            fresh[zone.id] = (zone, kept[1] if kept and kept[0] == zone
                              else Sessions(ZONE_CONFIRM, ZONE_GAP, ZONE_MIN))
        self.zones = fresh

    def doing(self) -> str | None:
        """"eating" or "drinking" while the head is in a zone now."""
        for zone, spells in self.zones.values():
            if spells.present:
                return "drinking" if zone.kind == "water" else "eating"
        return None

    def update(self, ts: float, heads: list) -> tuple[list, list, list]:
        """The spells that have just begun (zone, start), just ended (zone,
        start, end), and just ended too short to count (zone, start)."""
        begun, ended, dropped = [], [], []
        for zone, spells in self.zones.values():
            was, start = spells.present, spells.start
            spell = spells.update(ts, any(zone.holds(h) for h in heads))
            if spell:
                ended.append((zone, *spell))
            elif was and not spells.present:
                dropped.append((zone, start))
            elif not was and spells.present:
                begun.append((zone, spells.start))
        return begun, ended, dropped


def safe_name(text: str) -> str:
    return re.sub(r"[^\w-]", "-", text)


def resolve(url) -> str:
    """A stream's address: given as is, or read when it is needed (it holds a key that can change)."""
    return url() if callable(url) else url


def always() -> bool:
    return True


class Buffer(threading.Thread):
    """Copies the camera nonstop (no re-encoding) into SEGMENT-second pieces,
    RECORDINGS/.buffer/<camera>/<unix time>.ts, keeping BUFFER_SECONDS of them."""

    def __init__(self, name: str, url, live=always):
        super().__init__(daemon=True, name=f"buffer-{name}")
        self.cam, self.url, self.live = name, url, live
        self.dir = RECORDINGS / ".buffer" / safe_name(name)

    def run(self):
        self.dir.mkdir(parents=True, exist_ok=True)
        for old in self.dir.glob("*.ts"):  # from before a restart: their times may overlap the new ones
            old.unlink(missing_ok=True)
        threading.Thread(target=self._prune, daemon=True, name=f"prune-{self.cam}").start()
        while True:
            if not self.live():  # its camera is no longer watched
                time.sleep(5)
                continue
            try:
                self._capture()
            except OSError as e:
                log.warning("%s: cannot buffer: %s", self.cam, e)
            time.sleep(10)

    def _command(self) -> list[str]:
        return ["ffmpeg", "-hide_banner", "-loglevel", "error", "-rtsp_transport", "tcp", "-i", resolve(self.url),
                "-map", "0:v", "-c", "copy", "-f", "segment", "-segment_time", str(SEGMENT),
                "-segment_format", "mpegts", "-reset_timestamps", "1", "-strftime", "1",
                str(self.dir / "%s.ts")]

    def _capture(self):
        """Runs the capture until it stops, or until it has written nothing for STALL seconds: a
        camera or relay that goes quiet without closing the connection leaves ffmpeg waiting
        for ever, and with it every clip, so it is killed and started again."""
        with tempfile.TemporaryFile() as messages:
            proc = subprocess.Popen(self._command(), stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL,
                                    stderr=messages)
            started = time.time()
            while proc.poll() is None:
                time.sleep(min(2.0, STALL / 2))
                if not self.live():
                    proc.kill()
                    break
                quiet = time.time() - max(self._newest_piece(), started)
                if quiet > STALL:
                    log.warning("%s: nothing written for %.0f s, restarting the buffer", self.cam, quiet)
                    proc.kill()
                    break
            proc.wait()
            messages.seek(0)
            said = messages.read().decode(errors="replace").strip()[-200:]
        log.warning("%s: buffer stopped (%s), restarting", self.cam, said or proc.returncode)

    def _newest_piece(self) -> float:
        newest = 0.0
        for piece in self.dir.glob("*.ts"):
            try:
                newest = max(newest, piece.stat().st_mtime)
            except OSError:  # pruned just now
                pass
        return newest

    def _prune(self):
        while True:
            cutoff = time.time() - BUFFER_SECONDS
            for piece in self.dir.glob("*.ts"):
                if piece_time(piece) < cutoff:
                    piece.unlink(missing_ok=True)
            time.sleep(SEGMENT)

    def pieces(self) -> list[tuple[int, Path]]:
        """(start, path) of each piece, oldest first."""
        return sorted((piece_time(p), p) for p in self.dir.glob("*.ts"))

    def cut(self, start: float, end: float, out: Path) -> bool | None:
        """Writes [start, end] to [out]: True once done, None while the video
        up to [end] is not all written yet, False when it cannot be made."""
        pieces = self.pieces()
        # The piece holding [end] is finished once a later one has begun.
        if not pieces or pieces[-1][0] <= end:
            return None
        first = max((i for i, (t, _) in enumerate(pieces) if t <= start), default=0)
        covering = [i for i, (t, _) in enumerate(pieces) if t <= end]
        if not covering:  # the video it needs is older than the buffer reaches: it is gone
            return False
        last = max(covering)
        chosen = pieces[first:last + 1]
        if not chosen:
            return False
        listing = out.with_suffix(".txt")
        listing.write_text("".join(f"file '{p.as_posix()}'\n" for _, p in chosen))
        offset = max(0.0, start - chosen[0][0])
        try:
            # Writing a clip smaller takes CPU, so at a lower priority than watching the camera,
            # and a long clip (a groom's visit, up to 45 minutes) is given time to be written.
            subprocess.run(
                ["nice", "-n", "10", "ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-f", "concat",
                 "-safe", "0", "-ss", f"{offset:.2f}", "-i", str(listing), "-t", f"{end - start:.2f}",
                 "-an", *clip_encoding(), "-movflags", "+faststart", str(out)],
                check=True, stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE,
                timeout=120 + (end - start))
        except (subprocess.CalledProcessError, subprocess.TimeoutExpired, OSError) as e:
            log.warning("%s: cannot cut %s: %s", self.cam, out.name,
                        getattr(e, "stderr", b"").decode(errors="replace").strip()[-200:] or e)
            out.unlink(missing_ok=True)
            return False
        finally:
            listing.unlink(missing_ok=True)
        if out.exists() and out.stat().st_size > 10_000:
            return True
        out.unlink(missing_ok=True)
        return False


def clip_encoding() -> list[str]:
    """ffmpeg's options for how a clip is written: re-encoded smaller (H.264, which
    every phone plays), or the camera's stream copied when RECORD_HEIGHT is 0."""
    if RECORD_HEIGHT <= 0:
        return ["-c", "copy"]
    return ["-vf", f"scale=-2:min(ih\\,{RECORD_HEIGHT})", "-fpsmax", f"{RECORD_FPS:g}",
            "-c:v", "libx264", "-preset", RECORD_PRESET, "-crf", str(RECORD_CRF),
            "-profile:v", "main", "-pix_fmt", "yuv420p", "-g", "48"]


def make_thumbnail(clip: Path, at: float) -> bool:
    """Saves the frame [at] seconds into [clip] as a small JPEG beside it
    (same name, .jpg): the picture the app shows for the clip."""
    out = clip.with_suffix(".jpg")
    if not clip.exists():
        return False
    try:
        subprocess.run(
            ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-ss", f"{max(0.0, at):.2f}",
             "-i", str(clip), "-frames:v", "1", "-vf", "scale=480:-2", "-q:v", "5", str(out)],
            check=True, stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE,
            timeout=30)
    except (subprocess.CalledProcessError, subprocess.TimeoutExpired, OSError) as e:
        log.warning("cannot make a thumbnail of %s: %s", clip.name, e)
        out.unlink(missing_ok=True)
        return False
    return out.exists()


def clip_length(clip: Path) -> float | None:
    """How long [clip] runs, in seconds; None when it cannot be read."""
    try:
        probe = subprocess.run(
            ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(clip)],
            check=True, capture_output=True, text=True, timeout=30)
        return float(probe.stdout.strip())
    except (subprocess.CalledProcessError, subprocess.TimeoutExpired, OSError, ValueError):
        return None


def thumbnail_all() -> int:
    """Makes the thumbnail of every kept clip that has none yet (once, for
    clips cut before thumbnails were made). Returns how many it made."""
    made = 0
    for clip in sorted(RECORDINGS.glob("*.mp4")):
        if clip.with_suffix(".jpg").exists():
            continue
        length = clip_length(clip)
        if length and make_thumbnail(clip, length / 2):
            made += 1
    return made


def piece_time(path: Path) -> int:
    try:
        return int(path.stem)
    except ValueError:
        return 0


@dataclass
class Clip:
    """The video of one detection, from cutting it to attaching it."""
    external_id: str
    start: float                 # of the video, CLIP_BEFORE before the detection
    end: float | None = None     # None while the detection is still going on
    closed: bool = False         # the detection is over (and posted)
    cut: bool = False
    attempts: int = 0
    errors: int = 0              # rounds in which this clip itself raised
    opened: float = field(default_factory=time.time)
    fixed: bool = False          # [end] was set at the start, and the detection's own end does not move it
    most: float = CLIP_MAX       # the longest this clip runs: a longer spell keeps its start
    slot: str = "clip"           # which of the detection's clips: "clip", or "returnClip" for an away's coming back

    @property
    def key(self) -> str:
        return self.external_id if self.slot == "clip" else f"{self.external_id}-{self.slot}"

    @property
    def file(self) -> str:
        return f"{safe_name(self.key)}.mp4"


class Clipper(threading.Thread):
    """Cuts each detection's clip from the camera's Buffer once the video is
    there, and attaches it to the detection through the API."""

    ATTACH_TRIES = 20           # every BATCH_SECONDS: covers a detection still waiting to be posted
    MAX_ERRORS = 3              # rounds a clip may raise in before it is given up
    OPEN_FOR = 24 * 3600        # a spell never closed (its zone was redrawn) is given up after this

    def __init__(self, name: str, buffer: Buffer, api: "Api"):
        super().__init__(daemon=True, name=f"clips-{name}")
        self.cam, self.buffer, self.api = name, buffer, api
        self.clips: dict[str, Clip] = {}
        self.lock = threading.Lock()

    # Called by the Watcher, from the camera's thread.
    def begin(self, external_id: str, start: float, most: float = CLIP_MAX):
        """A spell has begun; its end is not known yet. Its clip runs to its
        end, or [most] seconds at the longest."""
        with self.lock:
            self.clips.setdefault(external_id, Clip(external_id, start - CLIP_BEFORE, most=most))

    def hold(self, external_id: str, start: float, end: float):
        """A spell has begun, but only [start] to [end] of it is kept: cut as
        soon as the video is there, attached once the spell is over."""
        with self.lock:
            self.clips.setdefault(external_id, Clip(external_id, start, end, fixed=True))

    def finish(self, external_id: str, end: float | None):
        """The spell is over: [end] when it counts, None when it does not."""
        with self.lock:
            clip = self.clips.get(external_id)
            if clip is None:
                return
            if end is None:  # too short to be a detection
                self.clips.pop(external_id)
                (RECORDINGS / clip.file).unlink(missing_ok=True)
                return
            if not clip.cut and not clip.fixed:
                clip.end = min(end + CLIP_AFTER, clip.start + CLIP_BEFORE + clip.most + CLIP_AFTER)
            clip.closed = True

    def moment(self, external_id: str, at: float, after: float, slot: str = "clip"):
        """A detection at one instant (a posture change, an away's coming
        back): [after] seconds of what follows."""
        clip = Clip(external_id, at - CLIP_BEFORE, at + after, closed=True, slot=slot)
        with self.lock:
            self.clips.setdefault(clip.key, clip)

    def forget(self, external_id: str):
        """The API turned the detection down: it will never have a clip."""
        with self.lock:
            clips = [c for c in self.clips.values() if c.external_id == external_id]
        for clip in clips:
            self._drop(clip)

    def run(self):
        while True:
            time.sleep(BATCH_SECONDS / 3)
            self.round(time.time())

    def round(self, now: float):
        """One round of [step], which never ends the thread: an error is logged and the next
        round tries again. (Detections go on without clips, and nothing looks wrong, if this
        thread dies, so it must not.)"""
        try:
            self.step(now)
        except Exception:
            log.exception("%s: a round of clips failed, going on", self.cam)

    def step(self, now: float):
        """Cuts every clip whose video is there, and attaches those whose detection is over."""
        with self.lock:
            clips = list(self.clips.values())
        ready = []
        for clip in clips:
            try:
                self._advance(clip, now, ready)
            except Exception:  # one clip that cannot be made must not hold up the others
                clip.errors += 1
                log.exception("%s: clip %s failed (%d of %d)", self.cam, clip.file, clip.errors, self.MAX_ERRORS)
                if clip.errors >= self.MAX_ERRORS:
                    self._drop(clip)
        if ready:
            self._attach(ready)

    def _advance(self, clip: Clip, now: float, ready: list[Clip]):
        if not clip.cut:
            if clip.end is None:
                longest = clip.start + CLIP_BEFORE + clip.most + CLIP_AFTER
                if now < longest:
                    return
                clip.end = longest  # still going on: keep its start
            done = self.buffer.cut(clip.start, clip.end, RECORDINGS / clip.file)
            if done is None:
                return
            if not done:
                self._drop(clip)
                return
            clip.cut = True
            log.info("%s: clip %s, %.0f s", self.cam, clip.file, clip.end - clip.start)
            # The middle of the clip: the horse at the waterer, walking out.
            make_thumbnail(RECORDINGS / clip.file, (clip.end - clip.start) / 2)
        if clip.closed:
            ready.append(clip)
        elif now - clip.opened > self.OPEN_FOR:
            self._drop(clip)

    def _attach(self, clips: list[Clip]):
        result = self.api.attach([{"externalId": c.external_id, "clip": c.file}
                                  | ({"slot": c.slot} if c.slot != "clip" else {}) for c in clips])
        if result is None:
            return  # API unreachable: try again next round
        missing = set(result.get("missing", []))
        for clip in clips:
            if clip.external_id not in missing:
                with self.lock:
                    self.clips.pop(clip.key, None)
                continue
            # Not stored (yet): still queued, or the API turned it down (e.g. too unsure).
            clip.attempts += 1
            if clip.attempts >= self.ATTACH_TRIES:
                self._drop(clip)

    def _drop(self, clip: Clip):
        with self.lock:
            self.clips.pop(clip.key, None)
        (RECORDINGS / clip.file).unlink(missing_ok=True)
        (RECORDINGS / clip.file).with_suffix(".jpg").unlink(missing_ok=True)


def prune_recordings():
    """Deletes recordings older than KEEP_DAYS, every hour."""
    while True:
        cutoff = time.time() - KEEP_DAYS * 86400
        for f in [*RECORDINGS.glob("*.mp4"), *RECORDINGS.glob("*.jpg")]:
            try:
                if f.stat().st_mtime < cutoff:
                    f.unlink()
            except OSError:
                pass
        time.sleep(3600)


# What a call to the API can fail with besides being refused: a connection cut mid-reply
# (http.client's errors are not OSErrors) or a reply that is not JSON.
API_ERRORS = (urllib.error.URLError, OSError, http.client.HTTPException, ValueError)


class Api:
    """Posts one camera's detections and heartbeats, with that camera's key."""

    def __init__(self, name: str, key: str):
        self.name, self.key = name, key
        self.queue: deque = deque(maxlen=500)
        self.lock = threading.Lock()
        self.on_skipped = None  # told the externalId of each detection the API turns down

    def add(self, event: dict):
        with self.lock:
            self.queue.append(event)

    def _call(self, method: str, path: str, body: dict | None = None, timeout: float = 15):
        data = json.dumps(body).encode() if body is not None else None
        req = urllib.request.Request(f"{API_URL}{path}", data=data, method=method,
                                     headers={"x-api-key": self.key, "content-type": "application/json"})
        with urllib.request.urlopen(req, timeout=timeout) as res:
            raw = res.read()
            return json.loads(raw) if raw else None

    def flush(self):
        with self.lock:
            events = list(self.queue)
        if not events:
            return
        try:
            result = self._call("POST", "/ingest/events", {"events": events})
        except API_ERRORS as e:  # kept for the next try; externalId makes repeats safe
            log.warning("%s: post failed, %d kept: %s", self.name, len(events), e)
            return
        with self.lock:
            for _ in events:
                self.queue.popleft()
        log.info("%s: accepted %s, duplicates %s", self.name, result["accepted"], result["duplicates"])
        for s in result.get("skipped", []):
            event = events[s["index"]]
            log.warning("%s: skipped %s: %s", self.name, event["kind"], s["reason"])
            if self.on_skipped and event.get("externalId"):
                self.on_skipped(event["externalId"])

    def sight(self, sight: dict):
        """Every frame: what it showed, for the live overlay. Never retried,
        and a quick timeout, so a slow API cannot hold up the frames."""
        try:
            self._call("POST", "/ingest/sight", sight, timeout=2)
            self.sight_failing = False
        except API_ERRORS as e:
            if not getattr(self, "sight_failing", False):
                log.warning("%s: sight failed: %s", self.name, e)
            self.sight_failing = True

    def heartbeat(self, status: dict):
        try:
            self._call("POST", "/ingest/heartbeat", status)
        except API_ERRORS as e:
            log.warning("%s: heartbeat failed: %s", self.name, e)

    def attach(self, clips: list[dict]) -> dict | None:
        """Hands the API each detection's clip; None when it cannot be reached."""
        try:
            return self._call("POST", "/ingest/clips", {"clips": clips})
        except API_ERRORS as e:
            log.warning("%s: attaching %d clip(s) failed: %s", self.name, len(clips), e)
            return None

    def zones(self) -> list | None:
        try:
            return self._call("GET", "/ingest/config")["zones"]
        except (*API_ERRORS, KeyError, TypeError) as e:
            log.warning("%s: cannot read zones: %s", self.name, e)
            return None


class LatestFrame(threading.Thread):
    """Reads a stream nonstop, keeping only the newest frame, reconnecting on loss.

    ffmpeg does the reading: it decodes only the keyframes (KEYFRAMES_ONLY), shrinks each to
    fit the model's input on one thread, and hands them over raw, so this process never
    decodes or resizes a full-size picture."""

    _SIZE = re.compile(r"Video: rawvideo\b.*?, (\d+)x(\d+)")

    def __init__(self, name: str, url, live=always, size: tuple[int, int] = (640, 384)):
        super().__init__(daemon=True, name=f"read-{name}")
        self.cam, self.url, self.live = name, url, live
        self.width, self.height = size
        self.keyframes = KEYFRAMES_ONLY  # turned off for this camera if its keyframes are too far apart
        self.frame, self.ts = None, 0.0
        self.lock = threading.Lock()

    def _command(self, url: str) -> list[str]:
        scale = f"scale={self.width}:{self.height}:force_original_aspect_ratio=decrease:flags=fast_bilinear"
        if not self.keyframes:
            scale = f"fps={2 * FPS:g}," + scale
        source = ["-rtsp_transport", "tcp", "-timeout", "10000000"] if url.startswith("rtsp") else []
        return ["ffmpeg", "-hide_banner", "-nostats", "-loglevel", "info", "-fflags", "nobuffer",
                *source, *(["-skip_frame", "nokey"] if self.keyframes else []), "-threads", "1",
                "-i", url, "-an", "-sn", "-vf", scale, "-fps_mode", "passthrough",
                "-f", "rawvideo", "-pix_fmt", "bgr24", "pipe:1"]

    def run(self):
        while True:
            if not self.live():  # its camera is no longer watched
                time.sleep(5)
                continue
            try:
                self._read()
            except OSError as e:
                log.warning("%s: cannot read the stream: %s", self.cam, e)
            time.sleep(2)

    def _read(self):
        proc = subprocess.Popen(self._command(resolve(self.url)), stdin=subprocess.DEVNULL,
                                stdout=subprocess.PIPE, stderr=subprocess.PIPE, bufsize=0)
        said: deque = deque(maxlen=5)
        size: list = []
        sized = threading.Event()

        def messages():  # the frame size ffmpeg writes, then anything it complains about
            for raw in proc.stderr:
                line = raw.decode(errors="replace").strip()
                found = not size and self._SIZE.search(line)
                if found:
                    size.extend((int(found[1]), int(found[2])))
                    sized.set()
                elif line and not line.startswith(("Input #", "Output #", "Stream", "Duration", "  ")):
                    said.append(line)
            sized.set()

        threading.Thread(target=messages, daemon=True, name=f"read-{self.cam}-log").start()
        try:
            if not sized.wait(30) or not size:
                log.warning("%s: cannot open stream (%s), retrying in 10 s", self.cam, " / ".join(said) or "no answer")
                time.sleep(8)
                return
            w, h = size
            nbytes = w * h * 3
            log.info("%s: stream open, reading %s at %dx%d", self.cam,
                     "keyframes" if self.keyframes else "frames", w, h)
            arrived: list[float] = []
            while self.live():
                buf = bytearray(nbytes)
                view, got = memoryview(buf), 0
                while got < nbytes:
                    n = proc.stdout.readinto(view[got:])
                    if not n:
                        break
                    got += n
                if got < nbytes:
                    log.warning("%s: stream lost (%s), reconnecting", self.cam, " / ".join(said) or proc.poll())
                    return
                frame, now = np.frombuffer(buf, np.uint8).reshape(h, w, 3), time.time()
                with self.lock:
                    self.frame, self.ts = frame, now
                if self.keyframes:
                    # Counted from the second frame (the first may have waited for the stream): two
                    # long gaps in a row, or one twice as long. A false alarm (the network stalled)
                    # only costs this camera some CPU, never what it sees.
                    arrived.append(now)
                    gaps = [b - a for a, b in zip(arrived[1:], arrived[2:])]
                    if gaps and (gaps[-1] > 2 * KEYFRAME_GAP_MAX
                                 or len(gaps) >= 2 and min(gaps[-2:]) > KEYFRAME_GAP_MAX):
                        log.warning("%s: a keyframe only every %.1f s, reading every frame instead "
                                    "(set the camera's keyframe interval to 1 s to save CPU)", self.cam, gaps[-1])
                        self.keyframes = False
                        return
                    if len(arrived) > 4:
                        del arrived[1:-3]  # the first, and the last three
        finally:
            proc.kill()
            proc.wait()

    def take(self):
        with self.lock:
            frame, ts, self.frame = self.frame, self.ts, None
        return frame, ts


class Watcher:
    """Everything one camera decides, from one sight at a time. Returns the
    detections to post; holds no network or video of its own, so a recorded
    file can be run through it as well (--test)."""

    def __init__(self, name: str, clipper: Clipper | None = None):
        self.name, self.clipper = name, clipper
        self.debounce, self.visits, self.away, self.zones = Debounce(), Visits(), Away(), Zones()
        self.moving = Moving()
        self.person_now = False
        self.person_change_samples = 0
        self.last_sight: Sight | None = None

    def sight(self, ts: float) -> dict:
        """What the last frame showed, with every box, and the settled status:
        drawn over the live video at this frame's time. The posture says since
        when it holds, so the overlay can switch at the frame it changed."""
        s = self.last_sight or Sight()
        status = self.status()
        d = self.debounce
        return {"at": utc_iso(ts),
                "posture": status["posture"], "confidence": status["confidence"],
                "postureSince": utc_iso(d.current_since) if status["posture"] and d.current_since else None,
                "person": s.person, "visit": self.visits.present,
                "horse": status["horse"], "doing": status["doing"],
                "boxes": [{"label": label, "score": round(score, 3), "box": [round(v, 4) for v in box]}
                          for label, score, box in s.boxes[:40]]}

    def status(self) -> dict:
        return {"posture": self.debounce.current if not self.away.present else None,
                "confidence": round(self.debounce.conf, 3) if self.debounce.current and not self.away.present
                else None,
                "person": self.person_now, "horse": not self.away.present,
                "doing": self.zones.doing() if not self.away.present else None,
                # Out of the stall since when: the API counts the spell while it runs.
                "outSince": utc_iso(self.away.start) if self.away.present else None}

    def see(self, ts: float, sight: Sight) -> list[dict]:
        events = []
        name = self.name
        self.last_sight = sight

        # Live presence needs a short debounce independent of care-visit timing.
        if sight.person == self.person_now:
            self.person_change_samples = 0
        else:
            self.person_change_samples += 1
            if self.person_change_samples == 2:
                self.person_now = sight.person
                self.person_change_samples = 0

        change = self.debounce.update(ts, sight.posture, sight.conf)
        if change:
            label, started, c = change
            log.info("%s: %s (%.2f)", name, label, c)
            external_id = f"{name}-{int(started)}-{label}"
            events.append({"kind": "posture", "startedAt": utc_iso(started), "confidence": round(c, 3),
                           "externalId": external_id, "data": {"posture": label}})
            if self._clips("posture"):
                self.clipper.moment(external_id, started, POSTURE_CLIP)

        out = self._away(ts, sight)
        if out:
            log.info("%s: out of the stall for %.0f min", name, (out[1] - out[0]) / 60)
            events.append({"kind": "away", "startedAt": utc_iso(out[0]), "endedAt": utc_iso(out[1]),
                           "externalId": self._away_id(out[0]), "data": {}})

        begun, ended, dropped = self.zones.update(ts, sight.heads)
        for zone, start in begun:
            if self._clips(zone.event_kind):
                self.clipper.begin(zone.external_id(name, start), start)
        for zone, start in dropped:
            if self._clips(zone.event_kind):
                self.clipper.finish(zone.external_id(name, start), None)
        for zone, start, end in ended:
            event = zone.event(name, start, end)
            log.info("%s: %s at %s, %.0f s", name, event["kind"], zone.label, end - start)
            events.append(event)
            if self._clips(zone.event_kind):
                self.clipper.finish(event["externalId"], end)

        walk = self._spell(self.moving, ts, self.moving.moved(ts, sight), "activity",
                           lambda start: f"{name}-{int(start)}-activity")
        if walk:
            start, end = walk
            log.info("%s: moving about the stall, %.0f s", name, end - start)
            events.append({"kind": "activity", "startedAt": utc_iso(start), "endedAt": utc_iso(end),
                           "externalId": f"{name}-{int(start)}-activity",
                           "data": {"name": MOVE_NAME, "place": "stall"}})

        visits = self.visits
        visit = self._spell(visits, ts, sight.person, "care", lambda start: f"{name}-{int(start)}-care")
        if visit:
            start, end = visit
            log.info("%s: stall visit, %.0f s", name, end - start)
            events.append(self._care(start, end))
            visits.posted = False
        elif not visits.present:
            visits.posted = False
        elif not visits.posted and visits.counts():
            log.info("%s: a person came into the stall", name)
            events.append(self._care(visits.start, visits.last))
            visits.posted = True
        return events

    def _care(self, start: float, end: float) -> dict:
        return {"kind": "care", "startedAt": utc_iso(start), "endedAt": utc_iso(end),
                "externalId": f"{self.name}-{int(start)}-care",
                "data": {"task": VISIT_TASK, "note": "Seen by the stall camera"}}

    def _clips(self, kind: str) -> bool:
        return self.clipper is not None and kind in CLIP_KINDS

    def _away(self, ts: float, sight: Sight):
        """Updates the horse's spells out of its stall. Rather than the whole
        spell, often hours, its clips are the horse walking out (the
        AWAY_CLIP before it was missed) and walking back in."""
        away = self.away
        was, start = away.present, away.start
        out = away.update(ts, not sight.horse)
        if self._clips("away"):
            if not was and away.present:
                self.clipper.hold(self._away_id(away.start), away.start - AWAY_CLIP, away.start + CLIP_AFTER)
            elif was and not away.present:
                self.clipper.finish(self._away_id(start), out[1] if out else None)
                if out:
                    self.clipper.moment(self._away_id(start), out[1], AWAY_CLIP, slot="returnClip")
        return out

    def _away_id(self, start: float) -> str:
        return f"{self.name}-{int(start)}-away"

    def _spell(self, spells: Sessions, ts: float, yes: bool, kind: str, external_id):
        """Updates [spells] like Sessions.update, telling the clipper when a
        spell begins and ends."""
        was, start = spells.present, spells.start
        spell = spells.update(ts, yes)
        if self._clips(kind):
            if not was and spells.present:
                # A groom's visit is kept whole, from going in to coming out.
                most = CARE_CLIP_MAX if kind == "care" else CLIP_MAX
                self.clipper.begin(external_id(spells.start), spells.start, most)
            elif was and not spells.present:
                self.clipper.finish(external_id(start), spell[1] if spell else None)
        return spell


class Feed:
    """A camera being watched. Its key can be replaced, and the camera dropped and brought back,
    while its threads run: they read its address and whether it is live each time they connect."""

    def __init__(self, cam: dict):
        self.name, self.camera_id, self.rtsp = cam["name"], cam.get("camera_id"), cam.get("rtsp")
        self.key, self.live = cam["key"], True
        self.api: "Api | None" = None

    @property
    def url(self) -> str:
        return self.rtsp or RELAY_RTSP.format(key=self.key, camera_id=self.camera_id)

    def set_key(self, key: str):
        self.key = key
        if self.api:
            self.api.key = key


def listed_cameras() -> list[dict] | None:
    """Every camera with a YOLO key in the admin website (GET /vision/cameras), named after its
    stall; None without VISION_TOKEN, or when the API cannot say right now."""
    if not VISION_TOKEN:
        return None
    req = urllib.request.Request(f"{API_URL}/vision/cameras", headers={"x-vision-token": VISION_TOKEN})
    try:
        with urllib.request.urlopen(req, timeout=15) as res:
            listed = json.loads(res.read())
        return [{"name": safe_name(f"{c['stall']}-{c['cameraId'][:6]}").lower(),
                 "camera_id": c["cameraId"], "key": c["key"]} for c in listed]
    except (*API_ERRORS, KeyError, TypeError) as e:
        log.warning("cannot read the cameras to watch: %s", e)
        return None


class Cameras:
    """The cameras watched: those in CAMERAS, and every one the API lists. A camera the API
    lists starts at once; a key replaced in the admin website is used from then on (also for a
    camera in CAMERAS); a camera that is no longer listed (its key revoked, or removed) stops
    being read and posted for. The cameras in CAMERAS are always watched."""

    def __init__(self, static: list[dict], start):
        self.static = {self._id(c): c for c in static}
        self.start = start  # starts the threads watching a new Feed
        self.feeds: dict[str, Feed] = {}

    @staticmethod
    def _id(cam: dict) -> str:
        return cam.get("camera_id") or f"rtsp:{cam['name']}"

    def sync(self, listed: list[dict] | None):
        """Brings the cameras watched in line with [listed]; None (the API cannot say) changes
        nothing that runs, so a moment's trouble with the API never stops a camera."""
        for cid, cam in self.static.items():
            if cid not in self.feeds:
                self._add(cid, cam)
        if listed is None:
            return
        wanted = {}
        for cam in listed:
            cid = self._id(cam)
            # A camera also in CAMERAS keeps its name there, so its clips and detections keep theirs.
            wanted[cid] = {**cam, "name": self.static[cid]["name"]} if cid in self.static else cam
        for cid, cam in wanted.items():
            feed = self.feeds.get(cid)
            if feed is None:
                self._add(cid, cam)
                continue
            if feed.key != cam["key"]:
                log.info("%s: new key", feed.name)
                feed.set_key(cam["key"])
            if not feed.live:
                log.info("%s: watched again", feed.name)
                feed.live = True
        for cid, feed in self.feeds.items():
            if cid not in wanted and cid not in self.static and feed.live:
                log.info("%s: no longer has a key, not watched", feed.name)
                feed.live = False

    def _add(self, cid: str, cam: dict):
        feed = self.feeds[cid] = Feed(cam)
        log.info("%s: watching", feed.name)
        self.start(feed)

    def live(self) -> int:
        return sum(feed.live for feed in self.feeds.values())


def watch(model: PostureModel, feed: Feed):
    name = feed.name
    url, live = (lambda: feed.url), (lambda: feed.live)
    reader = LatestFrame(name, url, live, (model.w, model.h))
    reader.start()
    still, last = Stillness(), None
    api, request = Api(name, feed.key), model.request()
    feed.api = api
    clipper = None
    if RECORD:
        buffer = Buffer(name, url, live)
        buffer.start()
        clipper = Clipper(name, buffer, api)
        clipper.start()
        api.on_skipped = clipper.forget
    watcher = Watcher(name, clipper)
    next_flush = next_beat = next_config = time.time()
    sent = None
    while True:
        if not feed.live:  # its key revoked: nothing it sees can be posted
            time.sleep(5)
            continue
        tick = time.time()
        if tick >= next_config:
            zones = api.zones()
            if zones is not None:
                watcher.zones.set(zones)
            next_config = tick + CONFIG_SECONDS
        frame, ts = reader.take()
        if frame is not None:
            if still.changed(frame, ts, person_seen=last is not None and last.person):
                last = model.detect(request, frame)
            SAMPLES[name] = SAMPLES.get(name, 0) + 1
            events = watcher.see(ts, replace(last))
            for event in events:
                api.add(event)
            if events:
                next_flush = 0  # post changes at once, so the app follows the video closely
            if SIGHTS:
                api.sight(watcher.sight(ts))
        if tick >= next_flush:
            api.flush()
            next_flush = tick + BATCH_SECONDS
        # What the camera sees now: sent every HEARTBEAT_SECONDS, and as soon as it changes.
        status = watcher.status()
        seen = (status["posture"], status["person"], status["horse"], status["doing"])
        if tick >= next_beat or seen != sent:
            api.heartbeat(status)
            sent, next_beat = seen, tick + HEARTBEAT_SECONDS
        time.sleep(max(0.0, 1.0 / FPS - (time.time() - tick)))


def test_video(model: PostureModel, path: str, zones: list):
    """Runs one video file at FPS samples per second of video and prints what would be sent."""
    cap = cv2.VideoCapture(path)
    request, watcher = model.request(), Watcher("test")
    watcher.zones.set(zones)
    counts: dict = {}
    next_t, n, runs, spent, t = 0.0, 0, 0, 0.0, 0.0
    still, sight = Stillness(), None
    while True:
        ok, frame = cap.read()
        if not ok:
            break
        t = cap.get(cv2.CAP_PROP_POS_MSEC) / 1000
        if t < next_t:
            continue
        next_t = t + 1.0 / FPS
        # As live: shrunk to the model's input first (the reader does it there), then the model
        # runs only when the picture changed.
        r = min(model.h / frame.shape[0], model.w / frame.shape[1])
        frame = cv2.resize(frame, (round(frame.shape[1] * r), round(frame.shape[0] * r)),
                           interpolation=cv2.INTER_LINEAR)
        if still.changed(frame, t, person_seen=sight is not None and sight.person):
            start = time.perf_counter()
            sight = model.detect(request, frame)
            spent += time.perf_counter() - start
            runs += 1
        sight = replace(sight)
        n += 1
        counts[sight.posture] = counts.get(sight.posture, 0) + 1
        counts["head"] = counts.get("head", 0) + bool(sight.heads)
        counts["person"] = counts.get("person", 0) + sight.person
        for event in watcher.see(t, sight):
            print(f"  {event['kind']:8} {json.dumps(event['data'])}")
    # Close whatever is still going at the end of the file, as if the video went on empty.
    for event in watcher.see(t + max(VISIT_GAP, ZONE_GAP, AWAY_AFTER, MOVE_GAP) + 1, Sight()):
        if event["kind"] != "away":
            print(f"  {event['kind']:8} {json.dumps(event['data'])}  (at the end)")
    print(f"{Path(path).name}: {n} samples, model run on {runs}, {counts}, {spent / max(runs, 1) * 1000:.0f} ms/frame")


def main():
    # force: importing openvino can install its own root handler, which would hide these logs
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s", force=True)
    parser = argparse.ArgumentParser()
    parser.add_argument("--test", nargs="+", metavar="VIDEO", help="video files to run offline; posts nothing")
    parser.add_argument("--zones", default="[]", help="with --test: zones as JSON, like the admin website saves them")
    args = parser.parse_args()
    model = PostureModel(MODEL)
    if args.test:
        for path in args.test:
            test_video(model, path, json.loads(args.zones))
        return
    static = json.loads(os.environ.get("CAMERAS", "[]"))
    if not static and not VISION_TOKEN:
        raise SystemExit("CAMERAS is empty and VISION_TOKEN unset: see vision/README.md")
    if RECORD:
        threading.Thread(target=prune_recordings, daemon=True, name="prune").start()
        # Clips cut before thumbnails were made get theirs, once, in the background.
        threading.Thread(
            target=lambda: log.info("made %d thumbnail(s) of earlier clips", thumbnail_all()),
            daemon=True, name="thumbnails").start()
    cameras = Cameras(static, lambda feed: threading.Thread(
        target=watch, args=(model, feed), daemon=True, name=f"watch-{feed.name}").start())
    cameras.sync(listed_cameras())
    log.info("watching %d camera(s), %.1f fps each, API %s%s", cameras.live(), FPS, API_URL,
             ", and every camera with a key there" if VISION_TOKEN else "")
    while True:
        time.sleep(CAMERAS_SECONDS if VISION_TOKEN else 3600)
        if VISION_TOKEN:
            cameras.sync(listed_cameras())


if __name__ == "__main__":
    main()
