# vision: the YOLO pipeline

Watches the stall cameras and tells the API what the horse is doing:
- its posture (`standing` / `lying_down`);
- eating and drinking: its head in a feeder or waterer area an admin drew
  over the camera's picture (**Stalls & cameras → Feed & water areas**);
- when it is out of its stall (`away`) and when it came back;
- each visit of a person to the stall (`care`);
- and a short **video clip** of every one of these, which the app and the
  admin website play. It follows the contract in
[backend/docs/vision-ingest.md](../backend/docs/vision-ingest.md).

```
cameras ─tunnel─► media (relay :8554) ─RTSP─► vision ─HTTP─► api /ingest/events
                                              (OpenVINO, CPU)      └► dashboard, reports
```

- Runs on the **main server**, in the same Docker stack as the API. It reads
  each camera through the relay with the camera's key, so it never needs the
  camera's password, and it reaches the API on the internal network.
- **CPU only.** The model is OpenVINO FP32 at 384×640: about 50 ms per frame
  on 8 cores and 80 ms on 2 threads. At 1 frame per second per camera, 5
  cameras use about 20% of 2 vCPUs. Use an **x86 (Intel/AMD)** server, not
  ARM.
- The relay pulls a camera only while someone reads it, and the pipeline
  reads all the time. So each watched camera sends about 1.2 Mbps from the
  club to the server, all the time.

## What it does

Each camera gets its own thread:
1. Read the stream and keep only the newest frame. Reconnect when the stream drops.
2. Once a second (`FPS`), run the model and take the most confident
   `standing` / `lying` box at or above `CONF` (0.35), and whether a
   `person` box is there too. The `head` class is not used yet.
3. Accept a new posture only after `CONFIRM` (5) samples in a row agree.
   Then queue a `posture` detection that starts when the new posture was
   first seen.
4. A person seen `CONFIRM` samples in a row starts a stall visit; nobody
   seen for `VISIT_GAP` (60 s) ends it. A visit of `VISIT_MIN` (60 s) or
   more is queued as a `care` detection ("Stall visit"), which fills the
   horse's Care vital.
5. The head (class `head`) inside a feed/water area for `ZONE_CONFIRM`
   samples starts eating/drinking; out of it for `ZONE_GAP` (20 s) ends it.
   A spell of `ZONE_MIN` (30 s) or more is posted as `feed` (kg) or `drink`
   (litres): its minutes times the area's rate. The areas are read from the
   API (`GET /ingest/config`) every minute.
6. No horse in view for `AWAY_AFTER` (120 s) means it is out of its stall;
   back in view for `AWAY_BACK` (10 s) ends that, posted as `away`.
7. ffmpeg copies the stream nonstop (no re-encoding, so little CPU) into
   `SEGMENT_SECONDS` (10 s) pieces under `RECORDINGS_DIR/.buffer/<camera>/`,
   keeping only the last ~50 minutes (enough for the longest clip). When a detection is over, its clip is
   cut from those pieces, from `CLIP_BEFORE` (5 s) before it to
   `CLIP_AFTER` (5 s) after it (a posture change keeps `POSTURE_CLIP`, 30 s,
   of what follows; a spell longer than `RECORD_MAX` keeps its first 10
   minutes, but a groom's visit (`care`) is kept whole, entry to exit, up to
   `CARE_RECORD_MAX`, 45 minutes; an `away` keeps two clips instead of one: the `AWAY_CLIP`, 15 s,
   of the horse walking out, and as much of it walking back in), saved to
   `RECORDINGS_DIR` (shared with the API), re-encoded smaller (H.264, at most
   `RECORD_HEIGHT` 480 pixels tall and `RECORD_FPS` 12 frames a second, about ten
   times smaller than the camera's own stream; the rolling buffer itself is that
   stream, copied untouched), with its middle frame beside it as
   a thumbnail (`<clip>.jpg`, which the app shows), and attached
   to the detection (`POST /ingest/clips`). A spell too short to count, or
   a detection the API turned down, has its clip deleted. Clips older than
   `RECORDINGS_KEEP_DAYS` (30) are deleted.
8. Post detections as soon as there are any, and retry the queue every
   `BATCH_SECONDS` (15). A failed post is kept and
   retried, and `externalId` makes repeats safe. Send a heartbeat every
   `HEARTBEAT_SECONDS` (60), and at once when the posture or the person
   changes, saying what the camera sees now. The admin website shows it
   under the camera (**Sees**).

## Set up

1. In `.env` next to `docker-compose.yml`, once, a secret the API and the
   pipeline share (at least 24 characters, e.g. `openssl rand -hex 24`):
   ```ini
   VISION_TOKEN=…
   ```
2. Admin website → **Stalls & cameras**: give each camera an RTSP address
   and use **Create key**. That is all: the pipeline asks the API which
   cameras have a key (`GET /vision/cameras`) every `CAMERAS_SECONDS` (60),
   starts on a new one at once, uses a replaced key from then on, and stops
   on a camera whose key is revoked, without restarting the others.
   A camera the relay doesn't serve can still be listed by hand:
   ```ini
   VISION_CAMERAS='[{"name":"door","rtsp":"rtsp://…","key":"hcs_…"}]'
   ```
   (Keys made before 2026-11-03 cannot be read back by the API: give such a
   camera a **New key**, or keep it in `VISION_CAMERAS` with `camera_id`.)
3. Start it with the rest of the stack:
   ```bash
   docker compose --profile vision up -d --build
   docker compose logs -f vision
   ```
   Expect `stream open`, then `standing (0.9x)` and `accepted 1`. In the
   admin website the camera's key no longer shows **Quiet**.

## Try it on a video file (no API, no Docker)

```bash
pip install -r vision/requirements.txt
python vision/worker.py --test path/to/clip.mp4
```

It prints each posture change, each stall visit and the time per frame.
The decisions (posture, visits) have tests that need no model or camera:

```bash
cd vision && python -m unittest test_worker
```

## Settings (environment)

| Name | Default | |
|---|---|---|
| `VISION_TOKEN` | | with it, every camera with a key in the admin website is watched |
| `CAMERAS_SECONDS` | `60` | how often that list is read |
| `CAMERAS` | `[]` | JSON list of `{name, key, camera_id \| rtsp}`, watched as well |
| `API_URL` | `http://api:3000` | |
| `RELAY_RTSP` | `rtsp://yolo:{key}@media:8554/cam-{camera_id}` | |
| `FPS` | `1` | frames analysed per second, per camera |
| `CONF` | `0.35` | lowest box confidence that counts |
| `CONFIRM` | `5` | samples in a row before a change is accepted |
| `VISIT_GAP` | `60` | seconds without a person that end a stall visit |
| `VISIT_MIN` | `60` | shortest stall visit that counts as care |
| `ZONE_CONFIRM` / `ZONE_GAP` / `ZONE_MIN` | `3` / `20` / `30` | eating/drinking spells |
| `AWAY_AFTER` / `AWAY_BACK` | `120` / `10` | seconds unseen before out; seen before back |
| `RECORD` | `1` | keep a video clip of each detection (`0`: none) |
| `CLIP_KINDS` | `posture,feed,drink,away,care` | which detections get one |
| `CLIP_BEFORE` / `CLIP_AFTER` | `5` / `5` | seconds of video before and after a detection |
| `POSTURE_CLIP` | `30` | seconds kept after a posture change |
| `AWAY_CLIP` | `15` | seconds of the horse walking out of its stall, and back in |
| `RECORD_MAX` | `600` | longest clip, seconds |
| `CARE_RECORD_MAX` | `2700` | longest clip of a groom's visit, seconds (the buffer holds this much video) |
| `SEGMENT_SECONDS` | `10` | length of the buffer's pieces |
| `RECORDINGS_KEEP_DAYS` | `30` | |
| `RECORD_HEIGHT` | `480` | tallest picture a clip keeps (never enlarged); `0` copies the camera's stream untouched |
| `RECORD_FPS` | `12` | most frames a second a clip keeps (a slower camera is left as it is) |
| `RECORD_CRF` | `30` | x264 quality: higher is smaller and softer (28 sharper, 33 smaller) |
| `RECORD_PRESET` | `veryfast` | x264 speed: slower is smaller but takes more CPU |
| `OV_THREADS` | `0` | CPU threads for OpenVINO (0 = it decides) |
| `MODEL` | `models/posture4-person-edits/posture4.xml` | The posture model; `models/posture4-overhead/` is the one it replaced |
