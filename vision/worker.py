"""The YOLO pipeline: watches stall cameras and posts what the horse is doing.

One thread per camera reads the video (through the media relay), runs the
posture model about once a second, and posts to the API
(backend/docs/vision-ingest.md):
  - a `posture` detection whenever the horse's posture changes;
  - a `care` detection for each visit of a person to the stall;
  - a heartbeat with what the camera sees right now, for the admin website.

    python worker.py                      # cameras from CAMERAS (see README.md)
    python worker.py --test clip.mp4      # one video file, prints postures, posts nothing
"""
import argparse
import json
import logging
import os
import threading
import time
import urllib.error
import urllib.request
from collections import deque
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
CONFIRM = int(os.environ.get("CONFIRM", "5"))            # samples in a row before a posture change is believed
VISIT_GAP = float(os.environ.get("VISIT_GAP", "60"))     # seconds without a person that end a stall visit
VISIT_MIN = float(os.environ.get("VISIT_MIN", "60"))     # shortest stall visit that counts as care
BATCH_SECONDS = float(os.environ.get("BATCH_SECONDS", "15"))
HEARTBEAT_SECONDS = float(os.environ.get("HEARTBEAT_SECONDS", "60"))
OV_THREADS = int(os.environ.get("OV_THREADS", "0"))      # 0 = OpenVINO decides

# Model class -> the API's posture. head is not used yet.
POSTURES = {0: "standing", 1: "lying_down"}
PERSON = 2
VISIT_TASK = "Stall visit"

log = logging.getLogger("vision")


def utc_iso(ts: float) -> str:
    return datetime.fromtimestamp(ts, timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")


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

    def detect(self, request, frame: np.ndarray) -> tuple[str | None, float, bool]:
        """The surest posture in [frame] (or None, 0) and whether a person is in it."""
        fh, fw = frame.shape[:2]
        r = min(self.h / fh, self.w / fw)
        nh, nw = round(fh * r), round(fw * r)
        canvas = np.full((self.h, self.w, 3), 114, np.uint8)
        top, left = (self.h - nh) // 2, (self.w - nw) // 2
        canvas[top:top + nh, left:left + nw] = cv2.resize(frame, (nw, nh), interpolation=cv2.INTER_LINEAR)
        x = canvas[:, :, ::-1].transpose(2, 0, 1)[None].astype(np.float32) / 255.0
        dets = request.infer({0: x})[0][0]  # (300, 6): x1 y1 x2 y2 score class
        return best_of(dets)


def best_of(dets: np.ndarray) -> tuple[str | None, float, bool]:
    """From the model's (n, 6) boxes: the most confident standing/lying box
    at or above CONF, its confidence, and whether a person is seen."""
    best, best_conf, person = None, 0.0, False
    for score, cls in dets[:, 4:6]:
        if score < CONF:
            continue
        if int(cls) == PERSON:
            person = True
        label = POSTURES.get(int(cls))
        if label and score > best_conf:
            best, best_conf = label, float(score)
    return best, best_conf, person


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


class Visits:
    """Turns sightings of a person in the stall into care visits.

    A visit starts once CONFIRM samples in a row see a person, and ends when
    nobody has been seen for VISIT_GAP seconds. Only a visit lasting
    VISIT_MIN seconds or more counts, so someone passing the door does not.
    """

    def __init__(self):
        self.streak, self.first = 0, 0.0
        self.start, self.last = None, 0.0

    @property
    def present(self) -> bool:
        return self.start is not None

    def update(self, ts: float, person: bool):
        """Returns (start, end) when a visit that counts has ended."""
        if person:
            if self.start is None:
                if self.streak == 0:
                    self.first = ts
                self.streak += 1
                if self.streak >= CONFIRM:
                    self.start = self.first
            self.last = ts
            return None
        self.streak = 0
        if self.start is not None and ts - self.last >= VISIT_GAP:
            start, end, self.start = self.start, self.last, None
            if end - start >= VISIT_MIN:
                return start, end
        return None


class Api:
    """Posts one camera's detections and heartbeats, with that camera's key."""

    def __init__(self, name: str, key: str):
        self.name, self.key = name, key
        self.queue: deque = deque(maxlen=500)
        self.lock = threading.Lock()

    def add(self, event: dict):
        with self.lock:
            self.queue.append(event)

    def _post(self, path: str, body: dict | None):
        data = json.dumps(body).encode() if body is not None else b""
        req = urllib.request.Request(f"{API_URL}{path}", data=data, method="POST",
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
            result = self._post("/ingest/events", {"events": events})
        except (urllib.error.URLError, OSError) as e:  # kept for the next try; externalId makes repeats safe
            log.warning("%s: post failed, %d kept: %s", self.name, len(events), e)
            return
        with self.lock:
            for _ in events:
                self.queue.popleft()
        log.info("%s: accepted %s, duplicates %s", self.name, result["accepted"], result["duplicates"])
        for s in result.get("skipped", []):
            log.warning("%s: skipped %s: %s", self.name, events[s["index"]]["data"], s["reason"])

    def heartbeat(self, status: dict):
        try:
            self._post("/ingest/heartbeat", status)
        except (urllib.error.URLError, OSError) as e:
            log.warning("%s: heartbeat failed: %s", self.name, e)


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


def watch(model: PostureModel, cam: dict):
    name = cam["name"]
    url = cam.get("rtsp") or RELAY_RTSP.format(key=cam["key"], camera_id=cam["camera_id"])
    reader = LatestFrame(name, url)
    reader.start()
    api, debounce, visits, request = Api(name, cam["key"]), Debounce(), Visits(), model.request()
    next_flush = next_beat = time.time()
    sent = None
    while True:
        tick = time.time()
        frame, ts = reader.take()
        if frame is not None:
            posture, conf, person = model.detect(request, frame)
            change = debounce.update(ts, posture, conf)
            if change:
                label, started, c = change
                log.info("%s: %s (%.2f)", name, label, c)
                api.add({"kind": "posture", "startedAt": utc_iso(started), "confidence": round(c, 3),
                         "externalId": f"{name}-{int(started)}-{label}", "data": {"posture": label}})
            visit = visits.update(ts, person)
            if visit:
                start, end = visit
                log.info("%s: stall visit, %.0f s", name, end - start)
                api.add({"kind": "care", "startedAt": utc_iso(start), "endedAt": utc_iso(end),
                         "externalId": f"{name}-{int(start)}-care",
                         "data": {"task": VISIT_TASK, "note": "Seen by the stall camera"}})
        if tick >= next_flush:
            api.flush()
            next_flush = tick + BATCH_SECONDS
        # What the camera sees now: sent every HEARTBEAT_SECONDS, and as soon as it changes.
        seen = (debounce.current, visits.present)
        if tick >= next_beat or seen != sent:
            api.heartbeat({"posture": debounce.current,
                           "confidence": round(debounce.conf, 3) if debounce.current else None,
                           "person": visits.present})
            sent, next_beat = seen, tick + HEARTBEAT_SECONDS
        time.sleep(max(0.0, 1.0 / FPS - (time.time() - tick)))


def test_video(model: PostureModel, path: str):
    """Runs one video file at FPS samples per second of video and prints what would be sent."""
    cap = cv2.VideoCapture(path)
    request, debounce, visits = model.request(), Debounce(), Visits()
    counts: dict = {}
    next_t, n, spent = 0.0, 0, 0.0
    while True:
        ok, frame = cap.read()
        if not ok:
            break
        t = cap.get(cv2.CAP_PROP_POS_MSEC) / 1000
        if t < next_t:
            continue
        next_t = t + 1.0 / FPS
        start = time.perf_counter()
        posture, conf, person = model.detect(request, frame)
        spent += time.perf_counter() - start
        n += 1
        counts[posture] = counts.get(posture, 0) + 1
        change = debounce.update(t, posture, conf)
        if change:
            print(f"  {change[1]:7.1f}s  -> {change[0]}  (conf {change[2]:.2f})")
        visit = visits.update(t, person)
        if visit:
            print(f"  {visit[0]:7.1f}s  -> stall visit, {visit[1] - visit[0]:.0f} s")
    print(f"{Path(path).name}: {n} samples, {counts}, {spent / max(n, 1) * 1000:.0f} ms/frame")


def main():
    # force: importing openvino can install its own root handler, which would hide these logs
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s", force=True)
    parser = argparse.ArgumentParser()
    parser.add_argument("--test", nargs="+", metavar="VIDEO", help="video files to run offline; posts nothing")
    args = parser.parse_args()
    model = PostureModel(MODEL)
    if args.test:
        for path in args.test:
            test_video(model, path)
        return
    cameras = json.loads(os.environ.get("CAMERAS", "[]"))
    if not cameras:
        raise SystemExit("CAMERAS is empty: see vision/README.md")
    for cam in cameras:
        threading.Thread(target=watch, args=(model, cam), daemon=True, name=f"watch-{cam['name']}").start()
    log.info("watching %d camera(s), %.1f fps each, API %s", len(cameras), FPS, API_URL)
    while True:
        time.sleep(3600)


if __name__ == "__main__":
    main()
