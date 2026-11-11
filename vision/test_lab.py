"""Internal, isolated video inference for the signed-in admin Test Lab."""
from collections import Counter
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Lock, Thread
from urllib.parse import parse_qs, urlsplit
from uuid import uuid4
import json
import math
import re
import shutil
import subprocess
import tempfile
import time

import cv2
import yt_dlp
import worker


ROOT = Path(tempfile.mkdtemp(prefix="test-lab-"))
MODELS = {path.parent.name: path for path in sorted(Path(worker.MODEL).parents[1].glob("*/*.xml"))}
DEFAULT = Path(worker.MODEL).parent.name
JOBS = {}
BUSY = Lock()
MAX_UPLOAD = 100 * 1024 * 1024
MAX_DURATION = 300
SAMPLE_FPS = 2
VIDEO_FPS = 12
cv2.setNumThreads(1)


def youtube_url(value):
    if not isinstance(value, str):
        raise ValueError("Enter a YouTube video link.")
    url = urlsplit(value.strip())
    parts = url.path.strip("/").split("/")
    video = None
    if url.scheme in ("http", "https") and url.netloc.lower() == "youtu.be" and len(parts) == 1:
        video = parts[0]
    if url.scheme in ("http", "https") and url.netloc.lower() in ("youtube.com", "www.youtube.com", "m.youtube.com"):
        if parts == ["watch"]:
            video = parse_qs(url.query).get("v", [None])[0]
        elif len(parts) == 2 and parts[0] in ("shorts", "live", "embed"):
            video = parts[1]
    if not video or not re.fullmatch(r"[A-Za-z0-9_-]{11}", video):
        raise ValueError("Enter a YouTube video link.")
    return f"https://www.youtube.com/watch?v={video}"


def ffmpeg(*args, timeout=240):
    subprocess.run(
        ["ffmpeg", "-nostdin", "-hide_banner", "-loglevel", "error", "-y", *map(str, args)],
        check=True, capture_output=True, timeout=timeout,
    )


def prepare(source, clip, start, duration, is_youtube):
    flags = []
    if is_youtube:
        options = {
            "format": "bv*[height<=720][protocol=https]/b[height<=720][protocol=https]",
            "quiet": True, "noplaylist": True, "socket_timeout": 15, "retries": 1,
            "js_runtimes": {"node": {}},
        }
        with yt_dlp.YoutubeDL(options) as downloader:
            info = downloader.extract_info(source, download=False)
        if info.get("is_live"):
            raise ValueError("Choose a recorded YouTube video or upload a clip.")
        if info.get("duration") and start >= info["duration"]:
            raise ValueError("The start time is past the end of the video.")
        source = info["url"]
        headers = "".join(f"{key}: {value}\r\n" for key, value in info.get("http_headers", {}).items())
        flags = ["-rw_timeout", "15000000", "-headers", headers]
    else:
        flags = ["-protocol_whitelist", "file"]
    ffmpeg("-threads", 1, *flags, "-ss", start, "-i", source, "-t", duration,
           "-an", "-vf", "scale=-2:'min(480,ih)',fps=12,format=yuv420p",
           "-c:v", "libx264", "-preset", "ultrafast", "-threads", 1, clip)


def infer(job, folder, source, start, duration, is_youtube):
    clip, overlay = folder / "clip.mp4", folder / "overlay.mp4"
    capture = writer = None
    try:
        job["stage"] = "Fetching YouTube clip" if is_youtube else "Preparing video"
        prepare(source, clip, start, duration, is_youtube)
        job["stage"] = "Loading model"
        worker.CONF = job["confidence"]
        model = worker.PostureModel(str(MODELS[job["model"]]))
        request = model.request()
        capture = cv2.VideoCapture(str(clip))
        width, height = (int(capture.get(prop)) for prop in (cv2.CAP_PROP_FRAME_WIDTH, cv2.CAP_PROP_FRAME_HEIGHT))
        if not width or not height:
            raise ValueError("No video frames in that time range.")
        writer = cv2.VideoWriter(str(overlay), cv2.VideoWriter_fourcc(*"mp4v"), VIDEO_FPS, (width, height))
        if not writer.isOpened():
            raise RuntimeError("Video writer unavailable")
        counts, samples = Counter(), []
        job.update(stage="Running model", expected=math.ceil(capture.get(cv2.CAP_PROP_FRAME_COUNT) / 6))
        for index in range(duration * VIDEO_FPS):
            ok, frame = capture.read()
            if not ok:
                break
            if index % (VIDEO_FPS // SAMPLE_FPS) == 0:
                sight = model.detect(request, frame)
                state = sight.posture or "No horse"
                counts[state] += 1
                counts["Person"] += int(sight.person)
                samples.append({"time": index / VIDEO_FPS, "state": state, "confidence": round(sight.conf, 3),
                                "person": sight.person, "heads": [(float(x), float(y)) for x, y in sight.heads]})
                job["processed"] = len(samples)
            if sight.box:
                x1, y1, x2, y2 = sight.box
                cv2.rectangle(frame, (int(x1 * width), int(y1 * height)), (int(x2 * width), int(y2 * height)),
                              (83, 218, 135), 2)
            for x, y in sight.heads:
                cv2.circle(frame, (int(x * width), int(y * height)), 5, (80, 185, 255), -1)
            label = f"{state} {sight.conf:.2f}" if sight.horse else state
            if sight.person:
                label += " | Person"
            cv2.putText(frame, label, (10, 24), cv2.FONT_HERSHEY_SIMPLEX, .65, (0, 0, 0), 4, cv2.LINE_AA)
            cv2.putText(frame, label, (10, 24), cv2.FONT_HERSHEY_SIMPLEX, .65, (255, 255, 255), 1, cv2.LINE_AA)
            writer.write(frame)
        writer.release()
        if not samples:
            raise ValueError("No video frames in that time range.")
        job["stage"] = "Encoding result"
        ffmpeg("-i", overlay, "-c:v", "libx264", "-preset", "veryfast", "-threads", 1,
               "-pix_fmt", "yuv420p", "-movflags", "+faststart", folder / "result.mp4")
        job.update(stage="Done", counts=dict(counts), samples=samples, sampleFps=SAMPLE_FPS)
    except yt_dlp.utils.DownloadError as error:
        message = str(error).lower()
        if "not a bot" in message or "429" in message:
            job.update(stage="Failed", error="YouTube blocked the server from fetching this video. Upload the clip to run the test.")
        else:
            job.update(stage="Failed", error="YouTube could not provide this video to the server. Try another link or upload the clip.")
    except ValueError as error:
        job.update(stage="Failed", error=str(error))
    except Exception as error:
        print(f"Run {folder.name}: {type(error).__name__}: {error}", flush=True)
        job.update(stage="Failed", error="Could not process this clip. Check the source and time range, then try again.")
    finally:
        if capture is not None:
            capture.release()
        if writer is not None:
            writer.release()
        for path in (clip, overlay, folder / "upload"):
            path.unlink(missing_ok=True)
        job["finished"] = time.monotonic()
        BUSY.release()


class LabHandler(BaseHTTPRequestHandler):
    def send_json(self, value, status=200):
        data = json.dumps(value).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        if self.path == "/models":
            return self.send_json({"models": list(MODELS), "default": DEFAULT})
        match = re.fullmatch(r"/runs/([a-f0-9]{32})(/video)?", self.path)
        job = JOBS.get(match[1]) if match else None
        if not job:
            return self.send_json({"message": "This run is no longer available."}, 404)
        if not match[2]:
            return self.send_json(job.copy())
        if job["stage"] != "Done":
            return self.send_json({"message": "The video is still processing."}, 409)
        try:
            with (ROOT / match[1] / "result.mp4").open("rb") as video:
                self.send_response(200)
                self.send_header("Content-Type", "video/mp4")
                self.end_headers()
                shutil.copyfileobj(video, self.wfile)
        except FileNotFoundError:
            self.send_json({"message": "This video is no longer available."}, 404)

    def do_POST(self):
        if self.path != "/runs":
            return self.send_json({"message": "Unknown Test Lab endpoint."}, 404)
        if not BUSY.acquire(blocking=False):
            return self.send_json({"message": "Another test is running. Try again when it finishes."}, 409)
        folder = None
        handed_off = False
        try:
            model = self.headers.get("X-Model")
            conf = float(self.headers.get("X-Confidence", ".35"))
            start = int(self.headers.get("X-Start", "0"))
            duration = int(self.headers.get("X-Duration", "60"))
            if model not in MODELS or not .05 <= conf <= .95 or not 0 <= start <= 86400 or not 1 <= duration <= MAX_DURATION:
                raise ValueError("Check the model, confidence and clip time range.")
            length = int(self.headers.get("Content-Length", "0"))
            if not 0 < length <= MAX_UPLOAD:
                raise ValueError("Choose a video up to 100 MB.")
            for previous, job in list(JOBS.items()):
                if time.monotonic() - job.get("finished", 0) > 3600 or len(JOBS) >= 8:
                    JOBS.pop(previous)
                    shutil.rmtree(ROOT / previous, ignore_errors=True)
            self.connection.settimeout(30)
            run_id = uuid4().hex
            folder = ROOT / run_id
            folder.mkdir()
            is_youtube = self.headers.get_content_type() == "application/json"
            if is_youtube:
                if length > 4096:
                    raise ValueError("Enter a YouTube video link.")
                source = youtube_url(json.loads(self.rfile.read(length)))
            else:
                source = folder / "upload"
                with source.open("wb") as output:
                    remaining = length
                    while remaining:
                        chunk = self.rfile.read(min(remaining, 1 << 20))
                        if not chunk:
                            raise ValueError("The upload ended early. Choose the video again.")
                        output.write(chunk)
                        remaining -= len(chunk)
            job = {"id": run_id, "stage": "Queued", "model": model, "confidence": conf, "processed": 0}
            JOBS[run_id] = job
            Thread(target=infer, args=(job, folder, source, start, duration, is_youtube), daemon=True).start()
            handed_off = True
            self.send_json(job.copy(), 202)
        except (ValueError, TimeoutError):
            self.send_json({"message": "Check the source, model and clip time range, then try again."}, 400)
        finally:
            if not handed_off:
                if folder:
                    shutil.rmtree(folder, ignore_errors=True)
                BUSY.release()


if __name__ == "__main__":
    ThreadingHTTPServer(("0.0.0.0", 8100), LabHandler).serve_forever()

