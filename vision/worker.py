"""The YOLO pipeline: watches stall cameras and posts what the horse is doing.

One thread per camera reads the video (through the media relay), runs the
model about once a second, and posts to the API
(backend/docs/vision-ingest.md):
  - `posture`: whenever the horse's posture (standing / lying down) changes;
  - `feed` / `drink`: each spell of the horse's head in a feeder or waterer
    area an admin drew over the camera's picture (fetched from the API);
  - `away`: each spell of the horse out of its stall (no horse in view);
  - `care`: each visit of a person to the stall, with a recording of it;
  - a heartbeat with what the camera sees right now, for the admin website.

    python worker.py                      # cameras from CAMERAS (see README.md)
    python worker.py --test clip.mp4      # one video file, prints what it sees, posts nothing
"""
import argparse
import json
import logging
import os
import re
import subprocess
import threading
import time
import urllib.error
import urllib.request
from collections import deque
from dataclasses import dataclass, field
from datetime import datetime, timezone
from pathlib import Path

os.environ.setdefault("OPENCV_FFMPEG_CAPTURE_OPTIONS", "rtsp_transport;tcp")
import cv2  # noqa: E402
import numpy as np  # noqa: E402
import openvino as ov  # noqa: E402

HERE = Path(__file__).resolve().parent
API_URL = os.environ.get("API_URL", "http://api:3000").rstrip("/")
RELAY_RTSP = os.environ.get("RELAY_RTSP", "rtsp://yolo:{key}@media:8554/cam-{camera_id}")
MODEL = os.environ.get("MODEL", str(HERE / "models/posture4-overhead/posture4.xml"))
FPS = float(os.environ.get("FPS", "1"))                  # frames analysed per second, per camera
CONF = float(os.environ.get("CONF", "0.35"))             # lowest box confidence that counts
CONFIRM = int(os.environ.get("CONFIRM", "5"))            # samples in a row before a change is believed
VISIT_GAP = float(os.environ.get("VISIT_GAP", "60"))     # seconds without a person that end a stall visit
VISIT_MIN = float(os.environ.get("VISIT_MIN", "60"))     # shortest stall visit that counts as care
ZONE_CONFIRM = int(os.environ.get("ZONE_CONFIRM", "3"))  # samples of the head in a zone that start eating/drinking
ZONE_GAP = float(os.environ.get("ZONE_GAP", "20"))       # seconds out of the zone that end it
ZONE_MIN = float(os.environ.get("ZONE_MIN", "10"))       # shortest spell that counts
AWAY_AFTER = float(os.environ.get("AWAY_AFTER", "120"))  # seconds with no horse in view before it is out
AWAY_BACK = float(os.environ.get("AWAY_BACK", "10"))     # seconds of horse in view that bring it back
RECORDINGS = Path(os.environ.get("RECORDINGS_DIR", "/recordings"))
RECORD = os.environ.get("RECORD", "1") == "1"            # record people's visits
RECORD_MAX = int(os.environ.get("RECORD_MAX", "900"))    # longest recording, seconds
KEEP_DAYS = float(os.environ.get("RECORDINGS_KEEP_DAYS", "14"))
BATCH_SECONDS = float(os.environ.get("BATCH_SECONDS", "15"))
HEARTBEAT_SECONDS = float(os.environ.get("HEARTBEAT_SECONDS", "60"))
CONFIG_SECONDS = float(os.environ.get("CONFIG_SECONDS", "60"))
OV_THREADS = int(os.environ.get("OV_THREADS", "0"))      # 0 = OpenVINO decides

# Model classes: 0 standing, 1 lying, 2 person, 3 head.
POSTURES = {0: "standing", 1: "lying_down"}
PERSON, HEAD = 2, 3
VISIT_TASK = "Stall visit"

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

    @property
    def horse(self) -> bool:
        return self.posture is not None


class PostureModel:
    """The posture4-overhead YOLO26s, exported to OpenVINO at 384x640 (NMS-free)."""

    def __init__(self, path: str):
        config = {"PERFORMANCE_HINT": "LATENCY"}
        if OV_THREADS:
            config["INFERENCE_NUM_THREADS"] = OV_THREADS
        self.compiled = ov.Core().compile_model(path, "CPU", config)
        _, _, self.h, self.w = self.compiled.inputs[0].shape

    def request(self):
        """One per thread: an infer request is not safe to share."""
        return self.compiled.create_infer_request()

    def detect(self, request, frame: np.ndarray) -> Sight:
        fh, fw = frame.shape[:2]
        r = min(self.h / fh, self.w / fw)
        nh, nw = round(fh * r), round(fw * r)
        canvas = np.full((self.h, self.w, 3), 114, np.uint8)
        top, left = (self.h - nh) // 2, (self.w - nw) // 2
        canvas[top:top + nh, left:left + nw] = cv2.resize(frame, (nw, nh), interpolation=cv2.INTER_LINEAR)
        x = canvas[:, :, ::-1].transpose(2, 0, 1)[None].astype(np.float32) / 255.0
        dets = request.infer({0: x})[0][0]  # (300, 6): x1 y1 x2 y2 score class, in input pixels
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
        if cls == PERSON:
            sight.person = True
        elif cls == HEAD:
            sight.heads.append(to_frame((x1 + x2) / 2, (y1 + y2) / 2))
        elif cls in POSTURES and score > sight.conf:
            sight.posture, sight.conf = POSTURES[cls], float(score)
    return sight


class Debounce:
    """Believes a new posture only after CONFIRM samples in a row agree."""

    def __init__(self):
        self.current, self.conf = None, 0.0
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
    """A person in the stall: a visit, once seen CONFIRM samples in a row,
    lasting until nobody is seen for VISIT_GAP; it counts from VISIT_MIN on,
    so someone passing the door does not."""

    def __init__(self):
        super().__init__(CONFIRM, VISIT_GAP, VISIT_MIN)


class Away(Sessions):
    """The horse out of its stall: no horse in view for AWAY_AFTER seconds
    starts it; the horse back in view for AWAY_BACK seconds ends it."""

    def __init__(self):
        super().__init__(max(1, round(AWAY_AFTER * FPS)), AWAY_BACK, AWAY_AFTER)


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
        return {"kind": "drink" if self.kind == "water" else "feed",
                "startedAt": utc_iso(start), "endedAt": utc_iso(end),
                "externalId": f"{name}-{int(start)}-{self.id}", "data": data}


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

    def update(self, ts: float, heads: list) -> list:
        """(zone, start, end) for each spell that has just ended."""
        ended = []
        for zone, spells in self.zones.values():
            spell = spells.update(ts, any(zone.holds(h) for h in heads))
            if spell:
                ended.append((zone, *spell))
        return ended


class Recorder:
    """Records the camera with ffmpeg (copying the stream, no re-encoding)
    while a person is in the stall, into RECORDINGS."""

    def __init__(self, name: str, url: str):
        self.name, self.url = re.sub(r"[^\w-]", "-", name), url
        self.proc, self.path = None, None

    def start(self, ts: float):
        if not RECORD or self.proc:
            return
        RECORDINGS.mkdir(parents=True, exist_ok=True)
        self.path = RECORDINGS / f"{self.name}-{int(ts)}.mp4"
        try:
            self.proc = subprocess.Popen(
                ["ffmpeg", "-hide_banner", "-loglevel", "error", "-rtsp_transport", "tcp", "-i", self.url,
                 "-map", "0:v", "-c", "copy", "-t", str(RECORD_MAX), "-movflags", "+faststart", "-y",
                 str(self.path)],
                stdin=subprocess.PIPE, stdout=subprocess.DEVNULL)
            log.info("%s: recording %s", self.name, self.path.name)
        except OSError as e:
            log.warning("%s: cannot record: %s", self.name, e)
            self.proc = None

    def stop(self, keep: bool) -> str | None:
        """Ends the recording; returns its file name if kept."""
        proc, path, self.proc, self.path = self.proc, self.path, None, None
        if not proc:
            return None
        try:
            proc.communicate(b"q", timeout=15)  # "q" lets ffmpeg finish the file properly
        except (subprocess.TimeoutExpired, OSError, ValueError):
            proc.kill()
        if keep and path.exists() and path.stat().st_size > 10_000:
            return path.name
        path.unlink(missing_ok=True)
        return None


def prune_recordings():
    """Deletes recordings older than KEEP_DAYS, every hour."""
    while True:
        cutoff = time.time() - KEEP_DAYS * 86400
        for f in RECORDINGS.glob("*.mp4"):
            try:
                if f.stat().st_mtime < cutoff:
                    f.unlink()
            except OSError:
                pass
        time.sleep(3600)


class Api:
    """Posts one camera's detections and heartbeats, with that camera's key."""

    def __init__(self, name: str, key: str):
        self.name, self.key = name, key
        self.queue: deque = deque(maxlen=500)
        self.lock = threading.Lock()

    def add(self, event: dict):
        with self.lock:
            self.queue.append(event)

    def _call(self, method: str, path: str, body: dict | None = None):
        data = json.dumps(body).encode() if body is not None else None
        req = urllib.request.Request(f"{API_URL}{path}", data=data, method=method,
                                     headers={"x-api-key": self.key, "content-type": "application/json"})
        with urllib.request.urlopen(req, timeout=15) as res:
            raw = res.read()
            return json.loads(raw) if raw else None

    def flush(self):
        with self.lock:
            events = list(self.queue)
        if not events:
            return
        try:
            result = self._call("POST", "/ingest/events", {"events": events})
        except (urllib.error.URLError, OSError) as e:  # kept for the next try; externalId makes repeats safe
            log.warning("%s: post failed, %d kept: %s", self.name, len(events), e)
            return
        with self.lock:
            for _ in events:
                self.queue.popleft()
        log.info("%s: accepted %s, duplicates %s", self.name, result["accepted"], result["duplicates"])
        for s in result.get("skipped", []):
            log.warning("%s: skipped %s: %s", self.name, events[s["index"]]["kind"], s["reason"])

    def heartbeat(self, status: dict):
        try:
            self._call("POST", "/ingest/heartbeat", status)
        except (urllib.error.URLError, OSError) as e:
            log.warning("%s: heartbeat failed: %s", self.name, e)

    def zones(self) -> list | None:
        try:
            return self._call("GET", "/ingest/config")["zones"]
        except (urllib.error.URLError, OSError, KeyError, TypeError) as e:
            log.warning("%s: cannot read zones: %s", self.name, e)
            return None


class LatestFrame(threading.Thread):
    """Reads a stream nonstop, keeping only the newest frame, reconnecting on loss."""

    def __init__(self, name: str, url: str):
        super().__init__(daemon=True, name=f"read-{name}")
        self.cam, self.url = name, url
        self.frame, self.ts = None, 0.0
        self.lock = threading.Lock()

    def run(self):
        while True:
            cap = cv2.VideoCapture(self.url, cv2.CAP_FFMPEG)
            if not cap.isOpened():
                log.warning("%s: cannot open stream, retrying in 10 s", self.cam)
                time.sleep(10)
                continue
            log.info("%s: stream open", self.cam)
            last = 0.0
            while True:
                # grab() keeps up with the stream; only the frames analysed are converted (retrieve)
                if not cap.grab():
                    log.warning("%s: stream lost, reconnecting", self.cam)
                    break
                now = time.time()
                if now - last < 0.5 / FPS:
                    continue
                ok, frame = cap.retrieve()
                if ok:
                    last = now
                    with self.lock:
                        self.frame, self.ts = frame, now
            cap.release()
            time.sleep(2)

    def take(self):
        with self.lock:
            frame, ts, self.frame = self.frame, self.ts, None
        return frame, ts


class Watcher:
    """Everything one camera decides, from one sight at a time. Returns the
    detections to post; holds no network or video of its own, so a recorded
    file can be run through it as well (--test)."""

    def __init__(self, name: str, recorder: Recorder | None = None):
        self.name, self.recorder = name, recorder
        self.debounce, self.visits, self.away, self.zones = Debounce(), Visits(), Away(), Zones()

    def status(self) -> dict:
        return {"posture": self.debounce.current if not self.away.present else None,
                "confidence": round(self.debounce.conf, 3) if self.debounce.current and not self.away.present
                else None,
                "person": self.visits.present, "horse": not self.away.present,
                "doing": self.zones.doing() if not self.away.present else None}

    def see(self, ts: float, sight: Sight) -> list[dict]:
        events = []
        name = self.name

        change = self.debounce.update(ts, sight.posture, sight.conf)
        if change:
            label, started, c = change
            log.info("%s: %s (%.2f)", name, label, c)
            events.append({"kind": "posture", "startedAt": utc_iso(started), "confidence": round(c, 3),
                           "externalId": f"{name}-{int(started)}-{label}", "data": {"posture": label}})

        out = self.away.update(ts, not sight.horse)
        if out:
            log.info("%s: out of the stall for %.0f min", name, (out[1] - out[0]) / 60)
            events.append({"kind": "away", "startedAt": utc_iso(out[0]), "endedAt": utc_iso(out[1]),
                           "externalId": f"{name}-{int(out[0])}-away", "data": {}})

        for zone, start, end in self.zones.update(ts, sight.heads):
            event = zone.event(name, start, end)
            log.info("%s: %s at %s, %.0f s", name, event["kind"], zone.label, end - start)
            events.append(event)

        was_here = self.visits.present
        visit = self.visits.update(ts, sight.person)
        if not was_here and self.visits.present and self.recorder:
            self.recorder.start(self.visits.start)
        if visit:
            start, end = visit
            clip = self.recorder.stop(keep=True) if self.recorder else None
            log.info("%s: stall visit, %.0f s%s", name, end - start, f", recorded {clip}" if clip else "")
            data = {"task": VISIT_TASK, "note": "Seen by the stall camera"}
            if clip:
                data["clip"] = clip
            events.append({"kind": "care", "startedAt": utc_iso(start), "endedAt": utc_iso(end),
                           "externalId": f"{name}-{int(start)}-care", "data": data})
        elif was_here and not self.visits.present and self.recorder:
            self.recorder.stop(keep=False)  # too short to count
        return events


def watch(model: PostureModel, cam: dict):
    name = cam["name"]
    url = cam.get("rtsp") or RELAY_RTSP.format(key=cam["key"], camera_id=cam["camera_id"])
    reader = LatestFrame(name, url)
    reader.start()
    api, request = Api(name, cam["key"]), model.request()
    watcher = Watcher(name, Recorder(name, url))
    next_flush = next_beat = next_config = time.time()
    sent = None
    while True:
        tick = time.time()
        if tick >= next_config:
            zones = api.zones()
            if zones is not None:
                watcher.zones.set(zones)
            next_config = tick + CONFIG_SECONDS
        frame, ts = reader.take()
        if frame is not None:
            events = watcher.see(ts, model.detect(request, frame))
            for event in events:
                api.add(event)
            if events:
                next_flush = 0  # post changes at once, so the app follows the video closely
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
    next_t, n, spent, t = 0.0, 0, 0.0, 0.0
    while True:
        ok, frame = cap.read()
        if not ok:
            break
        t = cap.get(cv2.CAP_PROP_POS_MSEC) / 1000
        if t < next_t:
            continue
        next_t = t + 1.0 / FPS
        start = time.perf_counter()
        sight = model.detect(request, frame)
        spent += time.perf_counter() - start
        n += 1
        counts[sight.posture] = counts.get(sight.posture, 0) + 1
        counts["head"] = counts.get("head", 0) + bool(sight.heads)
        counts["person"] = counts.get("person", 0) + sight.person
        for event in watcher.see(t, sight):
            print(f"  {event['kind']:8} {json.dumps(event['data'])}")
    # Close whatever is still going at the end of the file, as if the video went on empty.
    for event in watcher.see(t + max(VISIT_GAP, ZONE_GAP, AWAY_AFTER) + 1, Sight()):
        if event["kind"] != "away":
            print(f"  {event['kind']:8} {json.dumps(event['data'])}  (at the end)")
    print(f"{Path(path).name}: {n} samples, {counts}, {spent / max(n, 1) * 1000:.0f} ms/frame")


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
    cameras = json.loads(os.environ.get("CAMERAS", "[]"))
    if not cameras:
        raise SystemExit("CAMERAS is empty: see vision/README.md")
    if RECORD:
        threading.Thread(target=prune_recordings, daemon=True, name="prune").start()
    for cam in cameras:
        threading.Thread(target=watch, args=(model, cam), daemon=True, name=f"watch-{cam['name']}").start()
    log.info("watching %d camera(s), %.1f fps each, API %s", len(cameras), FPS, API_URL)
    while True:
        time.sleep(3600)


if __name__ == "__main__":
    main()
