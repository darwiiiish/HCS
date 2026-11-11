# Vision ingest: the contract for the YOLO pipelines

A pipeline watches a stall camera. It turns what the model sees into
**detections** and posts them to the API in batches. The server works out
which horse each detection belongs to: whichever horse stood in that
camera's stall at that moment. The server also builds the horse's
dashboard and daily reports from the detections.

The machine-readable version lives at `GET /docs` (Swagger) on the running API.

## Authentication

Each camera has its own key. Create it in the admin website under
**Stalls & cameras → Create key**. The key is shown only once. Send it on
every request:

```
x-api-key: hcs_…
```

The key identifies the camera, and so the stall, so detections never name
them. A pipeline that watches several cameras uses each camera's key for
that camera's detections. Issuing a new key, or revoking the current one,
takes effect immediately.

## Reading the video

The pipeline can read the camera directly (it knows the RTSP address), or
through the media relay. Reading through the relay keeps the camera's
password off the pipeline's machine and shares one connection to the camera
with everyone watching:

```
rtsp://yolo:<camera key>@<relay host>:8554/cam-<camera id>
```

## `POST /ingest/events`

Send up to 500 detections per request. Batches every 10–30 seconds work well.

```json
{
  "events": [
    {
      "kind": "drink",
      "startedAt": "2026-10-05T08:30:12Z",
      "endedAt": "2026-10-05T08:31:32Z",
      "confidence": 0.91,
      "externalId": "cam6b0e-1728117012-drink",
      "data": { "litres": 5.5 }
    }
  ]
}
```

| Field | Required | Notes |
|---|---|---|
| `kind` | yes | `drink`, `feed`, `activity`, `posture`, `care` or `away`. |
| `startedAt` | yes | ISO-8601 with timezone. At most 5 minutes in the future. |
| `endedAt` | yes, except for `posture` | A posture lasts until the horse's next posture. |
| `confidence` | no | 0–1. Detections below `INGEST_MIN_CONFIDENCE` (default 0.5) are dropped. |
| `externalId` | recommended | The pipeline's own id. If the same id arrives again, the repeat is ignored, so retrying a batch is safe. |
| `data` | yes | Depends on `kind`; see the next table. |

| `kind` | `data` | Mapping from YOLO |
|---|---|---|
| `drink` | `{ "litres"?: number }` | Horse's head at the waterer, from `startedAt` to `endedAt`. Water is measured by that time; `litres` is optional and is not shown. |
| `feed` | `{ "name": string, "kilograms"?: number }` | Horse eating at the manger, from `startedAt` to `endedAt`. Feed is measured by that time; `kilograms` is optional and is not shown. |
| `activity` | `{ "name": string, "place": "paddock" \| "stall", "location"?: string, "quality"?: 0–1 }` | Horse moving. `quality` rates the gait and whether there are signs of distress. |
| `posture` | `{ "posture": "standing" \| "lying_down" \| "rolling" }` | Send one when the posture changes. Repeated rolling marks the day restless in the daily report. |
| `care` | `{ "task": string, "note"?: string }` | A person working in the stall. Post it as soon as the visit counts, and again with the same `externalId` once it is over: the second moves the stored visit's `endedAt` later. |
| `away` | `{}` | The horse out of its stall, from `startedAt` to `endedAt`. |

Any `data` may also carry `"clip"`: the file name (`[\w-]+.mp4`) of the
detection's video in `RECORDINGS_DIR`. An `away` may carry a second,
`"returnClip"`: the horse coming back in, where `"clip"` is it going out.
A clip that is cut after the detection is posted is attached with
`POST /ingest/clips`.

Response:

```json
{ "accepted": 1, "duplicates": 0, "skipped": [{ "index": 3, "reason": "no horse in that stall at that time" }] }
```

A skipped detection is not an error. It means there was no horse to credit,
the confidence was too low, or the data was malformed. Log the reasons
rather than retrying.

## `POST /ingest/clips`

The video clips the pipeline has cut of detections it posted earlier, up to
100 at a time, each found by its `externalId` among this camera's stall's
detections:

```json
{ "clips": [{ "externalId": "stall-1-1760420000-water-1", "clip": "stall-1-1760420000-water-1.mp4" }] }
```

`"slot": "returnClip"` attaches the clip as an `away`'s coming back rather
than as its `"clip"`; leave it out otherwise.

Response:

```json
{ "attached": ["stall-1-1760420000-water-1"], "missing": [] }
```

`missing`: detections not stored (yet). Either still in the pipeline's
queue, so try again shortly, or turned down when posted (too unsure), so
give up after a few tries and delete the clip.

## `GET /ingest/config`

What the pipeline should know about its camera: the feeder and waterer
areas an admin drew over its picture.

```json
{ "zones": [{ "id": "water-1", "kind": "water", "label": "Waterer", "x": 0.1, "y": 0.2, "w": 0.1, "h": 0.1, "rate": 4 }] }
```

x, y, w, h are fractions of the picture from the top left; `rate` is litres
(water) or kg (feed) a minute.

## `POST /ingest/heartbeat`

Send this every minute or so, even when nothing is detected. The admin
website marks a camera's key **Quiet** when it has not been heard from for 5
minutes, and the owner's app says the AI is offline.

The body is optional. With it, the pipeline says what the camera sees right
now, which the admin website shows under the camera:

```json
{ "posture": "standing", "confidence": 0.91, "person": false }
```

| Field | Notes |
|---|---|
| `posture` | `standing`, `lying_down`, or `null` when it has not settled on one. |
| `confidence` | 0–1, for `posture`. |
| `person` | Whether a person is in the stall. |
| `horse` | Whether the horse is in its stall (false once it has been gone a while). |

## `POST /ingest/sight`

Optional, about once a second: what one analysed frame showed, for the
admin website to draw over the live video at that frame's time. Nothing is
stored; it goes straight to the admins watching, and a lost one is not
retried.

```json
{
  "at": "2026-11-04T18:44:16Z",
  "posture": "lying_down", "confidence": 0.82, "postureSince": "2026-11-04T18:44:14Z",
  "person": true, "visit": true, "horse": true, "doing": null,
  "boxes": [{ "label": "lying_down", "score": 0.82, "box": [0.62, 0.18, 0.95, 0.62] }]
}
```

| Field | Notes |
|---|---|
| `at` | When the frame was captured. |
| `posture`, `confidence` | The settled posture now, as in the heartbeat. |
| `postureSince` | The first frame that showed that posture, so the overlay switches at the frame it changed. |
| `person` | A person is in this frame. `visit`: a stall visit is running. |
| `boxes` | Up to 50: `label` is `standing`, `lying_down`, `person` or `head`; `box` is x1, y1, x2, y2 as fractions of the picture from the top left. |

## What happens next

- **Today's detections** reach the owner's open dashboard within about a
  second (`horse.day.updated`).
- **A detection for a day that is already over** (one that arrived late) gets
  that day's report rebuilt. Reports an admin has edited are left alone.
- **At 00:00:30 club time** (`CLUB_TIMEZONE`) the API files yesterday's report
  for every horse.
- **A horse lying down for `LONG_LIE_MINUTES`** (default 180) gets a
  `long_lie` alert on its day (`alerts`), shown on the owner's dashboard and
  the admin website. The day also says whether a pipeline is watching the
  stall (`vision`).
