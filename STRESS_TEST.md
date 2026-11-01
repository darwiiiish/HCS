# HCS stress test — 2026-11-01

Heavy load test of every part of HCS: the API the app and the admin website
use, the camera (vision) ingest, live updates over sockets, account deletion,
sign-in, and the camera stream.

**Result: the system works well at realistic load, with 0 server errors up
to 50 members using the app at the same moment on 2 CPUs (the live server's
size). Two problems were found and fixed: wrong passwords sent at the same
moment when deleting an account, and the camera stream running 8 s behind
live (now about 4.4 s).**

## How it was run

- The load ran against a separate copy of the system in Docker (Postgres 17,
  Redis 7, and the API built from `main`, with 5 database connections and the
  rate limit at 300 per minute), never against the live server. The live
  server only got read-only checks: stream viewers and CPU use.
- Each simulated member signs in, keeps a live-updates socket open and makes
  about 2 requests a second, the same calls the app makes: horses, the horse
  day (today and yesterday), reports, vitals, camera tickets, the support chat,
  language, push registration, and wrong delete passwords.
- Each simulated camera sends heartbeats, reads its config and posts live
  events; 100 events per camera are loaded first as history.
- One admin uses the admin website at the same time: users, horses, stalls,
  conversations and replies to members.
- Tools and raw results: [infra/stress/](infra/stress/).

## Load results

| Members at the same moment | API CPUs | Requests/s | Server errors | Typical response (p50) | Slow responses (p95) |
|---|---|---|---|---|---|
| 5 | 1 | 17 | 0 | 2–63 ms | under 0.3 s |
| 25 | 1 | 57 | 0 | 3–117 ms (push registration 0.5 s) | mostly under 0.6 s |
| 50 | 2 | 95 | 0 | 14–385 ms | mostly under 0.7 s |
| 97 | 1 | 29 | 120 | seconds | 5–20 s (overloaded) |

- **Slowest at 50 members:** camera heartbeats and push registration, up to
  2.5–3.8 s at the slowest; both run in the background, nobody waits on them.
- **Sign-in** takes about 250 ms on its own on purpose (password hashing with
  argon2), and up to 1.5 s when 50 members sign in at the same moment.
- **Camera history ingest:** 3,200 events in 8 s, 11,200 in 25 s, 21,200 in
  29 s on 2 CPUs (about 740 events a second).
- **Live updates:** every socket connected in every run (5, 25, 50, 97), none
  failed.
- **Overload (97 members on 1 CPU):** about 4 times what 1 CPU handles. The
  120 errors were camera live events refused while the database was too busy
  (Prisma P2028). The vision service keeps refused events and sends them
  again (and the API stores each event once), so detections arrive late, not
  lost. Everything else answered, only slowly.
- **Capacity:** about 25 members using the app at the same moment per API
  CPU. Members who are signed in but not using the app cost nothing.

## Correctness under load

| Check | Result |
|---|---|
| The same 20 camera events sent 5 times at once | Stored 20 times, not 100: **pass** |
| One refresh token used twice at once | One 200 and one 401: **pass** |
| 5 wrong delete passwords sent at once | Before the fix (the 5, 25 and 97 member runs), 3 were counted as tries instead of 2 (**fail**). Fixed in `79b5c6f`: 2 tries, then the 1-hour hold (403, 403, 429, 429, 429): **pass** |
| The right password during the hold | Refused (429), the account is kept: **pass** |

## Camera stream

| | Before | After |
|---|---|---|
| Behind live in the player | about 8.3 s | about 4.4 s |
| hls.js held behind (3 × target duration) | 6.0 s | 3.0 s |
| Downloading a new segment | about 500 ms | about 210 ms |
| Stalls | 0 | 0 |

- **Cause:** the camera sends B-frames with a keyframe every second. With
  `hlsSegmentDuration: 1s` the relay put a target duration of 2 s on its 1 s
  segments, and players stay 3 target durations behind live.
- **Fix (`2880413`, live):** `hlsSegmentDuration: 500ms` in
  [infra/mediamtx/mediamtx.yml](infra/mediamtx/mediamtx.yml) keeps 1 s
  segments with a target duration of 1 s. On the server,
  `net.ipv4.tcp_slow_start_after_idle = 0` stops new segments downloading
  slowly after each pause (see [DEPLOYMENT.md](DEPLOYMENT.md)).
- **Low-Latency HLS was not used:** real cameras' uneven frame timing breaks
  it on Android and Apple devices (explained in `mediamtx.yml`).
- **30 viewers** at once on the live relay: served without trouble.
- **Measured on the test camera** (a recording played in a loop, 720p,
  20 fps, 1 Mbps, keyframe every second). Set each real camera to a keyframe
  (I-frame) interval of 1 second, or the delay goes back up.

## Live server

- AWS t3.large: 2 vCPUs, unlimited CPU credits.
- CPU at 45–55% around the clock, about 1 core of it the vision service.
- With unlimited credits the use above the baseline is charged, about 2
  extra credits every 5 minutes. A bigger or compute-type server would cost
  less if this continues.

## Running it again

From [infra/stress/](infra/stress/), with Docker and an API image built from
`main` and tagged `hcs-api-stress`:

```sh
CPUS=1 sh infra/stress/up.sh                           # fresh separate stack
sh "$PWD/infra/stress/run.sh" 25 90 r25                 # 25 members for 90 s
python infra/stress/hls_viewers.py cams.json cam01 30 60 0   # 30 stream viewers
```

`run.sh` needs an absolute path. `cams.json` holds the camera keys: keep it
out of git (it is ignored).
