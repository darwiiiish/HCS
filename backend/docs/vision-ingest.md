# Vision ingest: the contract for the YOLO pipelines

A pipeline watches one or more stall cameras. It turns what the model sees
into **detections** and posts them to the API in batches. The server works
out which horse each detection belongs to: whichever horse stood in that
stall at that moment. The server also builds the horse's dashboard and daily
reports from the detections.

The machine-readable version lives at `GET /docs` (Swagger) on the running API.

## Authentication

Create a key in the admin website under **Vision sources**. It is shown only
once. Send it on every request:

```
x-api-key: hcs_…
```

A key may be bound to one camera, in which case detections can leave out
`cameraId` and `stallCode`. Revoking a key in the admin website takes effect
immediately.

## `POST /ingest/events`

Send up to 500 detections per request. Batches every 10–30 seconds work well.

```json
{
  "events": [
    {
      "cameraId": "6b0e…",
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
| `cameraId` or `stallCode` | one of them, unless the key is bound to a camera | Identifies the stall. |
| `kind` | yes | `drink`, `feed`, `activity`, `posture` or `care`. |
| `startedAt` | yes | ISO-8601 with timezone. At most 5 minutes in the future. |
| `endedAt` | yes, except for `posture` | A posture lasts until the horse's next posture. |
| `confidence` | no | 0–1. Detections below `INGEST_MIN_CONFIDENCE` (default 0.5) are dropped. |
| `externalId` | recommended | The pipeline's own id. If the same id arrives again, the repeat is ignored, so retrying a batch is safe. |
| `data` | yes | Depends on `kind`; see the next table. |

| `kind` | `data` | Mapping from YOLO |
|---|---|---|
| `drink` | `{ "litres": number }` | Horse's head at the waterer. Estimate litres from the duration × flow rate, or read them from a flow sensor. |
| `feed` | `{ "name": string, "kilograms": number }` | Horse eating at the manger. Kilograms come from the scale, or are estimated. |
| `activity` | `{ "name": string, "place": "paddock" \| "stall", "location"?: string, "quality"?: 0–1 }` | Horse moving. `quality` rates the gait and whether there are signs of distress. |
| `posture` | `{ "posture": "standing" \| "lying_down" \| "rolling" }` | Send one when the posture changes. Repeated rolling lowers the wellness score. |
| `care` | `{ "task": string, "note"?: string }` | A person working in the stall. |

Response:

```json
{ "accepted": 1, "duplicates": 0, "skipped": [{ "index": 3, "reason": "no horse in that stall at that time" }] }
```

A skipped detection is not an error. It means there was no horse to credit,
the confidence was too low, or the data was malformed. Log the reasons
rather than retrying.

## `POST /ingest/heartbeat`

Send this every minute or so, even when nothing is detected. The admin
website marks a source **Quiet** when it has not been heard from for 5
minutes.

## What happens next

- **Today's detections** reach the owner's open dashboard within about a
  second (`horse.day.updated`).
- **A detection for a day that is already over** (one that arrived late) gets
  that day's report rebuilt. Reports an admin has edited are left alone.
- **At 00:15 club time** (`CLUB_TIMEZONE`) the API files yesterday's report
  for every horse.
