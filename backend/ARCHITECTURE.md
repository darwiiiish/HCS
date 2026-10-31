# Backend architecture

How the H_C_S backend is put together: which containers run, how they reach
each other, how the API's code is laid out, and what happens on each of the
main flows; how the mobile app connects; and how it scales and is kept
running. For setup commands see the [README](../README.md).

## 1. The containers and how they connect

### The rule: one door

Phones and browsers only ever talk to **the gateway**. It is the only
container with ports open to the outside, and it passes each request to the
right container inside. The database, Redis, the API, the relay's control
API and the cameras are never reached directly from outside.

```
 OUTSIDE                          GATEWAY (Caddy)       edge network                  data network (internal)
                                  the only door
 Flutter app ─┬─ REST + WebSocket ─► API_SITE  ───────► api ×N ──────────────────────► db     (Postgres 17)
              └─ live video (HLS) ─► LIVE_SITE ───────► media ──► cameras (RTSP pull)   redis  (message bus)
 Admin site ─── pages ─────────────► ADMIN_SITE ──────► admin                          migrate ─► db (runs once)
 (browser)  ─── REST + WebSocket ──► API_SITE
            └── live video ────────► LIVE_SITE
                                                         api   ──► media:9997  registers cameras
                                                         media ──► api:3000    "may this viewer watch?"
                                                         api   ──► redis       Socket.IO events between copies
 YOLO pipeline ── POST /ingest ────► API_SITE
               └─ RTSP read ──────────────────────────► media:8554 (its own port, with the camera's key)
```

| Container | Image | Networks | Job |
|---|---|---|---|
| `gateway` | `caddy:2-alpine` | edge | The door. Routes each public address to its container, adds HTTPS on a server, and spreads API requests over every copy of the API. |
| `api` | `hcs-api` (from `backend/`) | edge + data | Every read and write. Stateless, so it can run as several copies. |
| `migrate` | `hcs-api` | data | Applies pending database migrations, then exits. The API starts only after it succeeds. |
| `media` | `bluenviron/mediamtx:1` | edge | Live video. Pulls a camera only while someone watches, and serves it as standard HLS. |
| `admin` | built from `admin/` | edge | Serves the admin website's pages. Their code runs in the browser. |
| `db` | `postgres:17-alpine` | data | All the data, in the `hcs-db` volume. |
| `redis` | `redis:7-alpine` | data | Carries Socket.IO events between copies of the API. Stores nothing. |
| `backup` | `postgres:17-alpine` | data | Dumps the database into `./backups` at start and every night at 03:00 club time; keeps 14 days. |
| `demo-camera` | `bluenviron/mediamtx:1-ffmpeg` | edge | A fake camera (`--profile demo` only). |

**Two networks.**
- `edge` holds the gateway and the application containers.
- `data` holds Postgres and Redis. It is `internal`: it has no internet
  access, and nothing outside it can connect in. Only `api` and `migrate`
  sit on both networks, so even the gateway or the relay cannot reach the
  database.

Inside a network, containers find each other by service name (`db`, `api`,
`media`…). Docker's DNS answers with that container's address, or with every
copy's address when a service is scaled.

**Start order**, enforced by `depends_on` and health checks:

```
db (healthy) ────┬──► migrate (exits 0) ──┬──► api (healthy) ──► media ──► gateway
redis (healthy) ─┴────────────────────────┘     admin (healthy) ─────────┘
```

The relay waits for the API, because it asks the API about every viewer. The
API in turn retries its first camera sync every 2 seconds until the relay
answers, so cameras can be watched as soon as the relay is up.

### On the cloud server: reaching the club's cameras

The server runs in the cloud; the cameras stay on the club's private
network. An encrypted tunnel (Tailscale or WireGuard, from the server to an
always-on link box at the club) routes the camera network, e.g.
`192.168.1.0/24`, to the server. Containers use the host's routes, so the
relay opens `rtsp://…@192.168.1.20/…` as if the cameras were local. The
relay pulls each camera once, only while someone watches it, so the club's
upload carries one stream per watched camera, and members are served from
the cloud. YOLO pipelines run at the club and post detections to the API
over HTTPS. Setup: [DEPLOYMENT.md](../DEPLOYMENT.md), step 1b.

```
 club: cameras ◄─RTSP─ link box ══ tunnel ══ server: media ─► gateway ─► phones
       YOLO box ─────────── HTTPS POST /ingest ──────► gateway ─► api
```

### What is open, in each setup

The topology is in `docker-compose.yml`. What is opened to the outside sits
in a second file added on top of it:

| | Development (`docker-compose.override.yml`, loaded by `docker compose up`) | A server (`docker-compose.prod.yml`) |
|---|---|---|
| API | gateway `:3000`, plain HTTP | gateway `https://API_SITE` (e.g. `api.club.com`) |
| Live video | gateway `:8888` | gateway `https://LIVE_SITE` (e.g. `live.club.com`) |
| Admin website | gateway `:3001` | gateway `https://ADMIN_SITE` (e.g. `admin.club.com`) |
| Postgres | `127.0.0.1:5432`, this machine only (Prisma, tests) | not published |
| Relay RTSP | `:8554` | closed (YOLO reads the cameras at the club; can be opened in `docker-compose.prod.yml`) |
| Relay control API (`9997`), Redis, the API's own `3000` | never published | never published |

Development keeps the exact addresses the app and the admin website already
use, so nothing in them changes. On a server, Caddy gets and renews Let's
Encrypt certificates for the three names by itself, and keeps them in the
`caddy-data` volume.

### Settings and secrets

The root `.env` (copied from `.env.example`) is the only settings file for
the Docker stack. `docker-compose.yml` hands each container exactly the
variables it needs, so the compose file shows who receives what.

| Setting | Who gets it | Used for |
|---|---|---|
| `JWT_ACCESS_SECRET` | api | Signing access tokens and camera tickets |
| `MEDIA_SECRET` | api | Signing in to the relay's control API |
| `POSTGRES_PASSWORD` | db, api, migrate | The database login (`hcs` by default in development) |
| `CLUB_TIMEZONE` | api | When a horse's day starts and ends |
| `API_SITE`, `LIVE_SITE`, `ADMIN_SITE` | gateway, the admin build, api (CORS) | The public names on a server |
| `RATE_LIMIT_PER_MINUTE` | api | Requests per member per minute (default 300) |
| `API_DOCS` | api | Serve `/docs` (on in development, off by default on a server) |
| `BACKUP_KEEP_DAYS` | backup | How many days of dumps to keep (default 14) |
| `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` | api | Notifications to members' phones (a vital at 100%, the daily report ready); unset, they are only logged |

`backend/.env` is separate. It is only for running the API with npm on
your machine.

## 2. Connecting the mobile app

The app needs exactly two addresses, given when it is built:

| `--dart-define` | Points at | Carries |
|---|---|---|
| `API_BASE_URL` | the gateway's API address | REST (dio), and the Socket.IO WebSocket on the same address |
| `MEDIA_BASE_URL` | the gateway's video address | `GET /cam-<id>/index.m3u8`, with the ticket as `Authorization: Bearer` |

If `MEDIA_BASE_URL` is left out, the app uses the API's host on port 8888,
which is right in development. Both addresses must be the root of their
host, with no path such as `/api`: the Socket.IO client would read a path as
a namespace, and ticket paths start with `/`. That is why the gateway routes
by hostname (or by port) rather than by path.

**During development** (the stack running on your PC):

| Where the app runs | How it reaches the gateway | Command |
|---|---|---|
| Android emulator | `10.0.2.2` is your PC | `flutter run` (defaults to `http://10.0.2.2:3000`) |
| Desktop preview (Edge) | `localhost` | `.\emulator.ps1` |
| Phone on USB | `adb reverse` maps the phone's `localhost:3000` and `:8888` to your PC | `.\physical.ps1` |
| Phone on the same Wi-Fi | your PC's LAN address; allow ports 3000 and 8888 in Windows Firewall | `flutter run --dart-define=API_BASE_URL=http://192.168.1.50:3000` |

**For members' phones** (the stack on a server, with `docker-compose.prod.yml`):

```bash
flutter build appbundle --release \
  --dart-define=API_BASE_URL=https://api.club.com \
  --dart-define=MEDIA_BASE_URL=https://live.club.com
flutter build ipa --release \
  --dart-define=API_BASE_URL=https://api.club.com \
  --dart-define=MEDIA_BASE_URL=https://live.club.com
```

Everything then goes over HTTPS and WSS to the gateway. A phone opens:
1. HTTPS requests to `api.club.com` (sign-in, horses, days, reports, camera
   tickets);
2. one WSS connection to `api.club.com/socket.io` while signed in, which
   only tells it what to refetch;
3. HTTPS video from `live.club.com` while a camera is on screen.

It never touches the database, Redis, the relay's control API or a camera.
Moving to another server only means pointing the DNS names at it; the app
keeps working without a rebuild.

## 3. The API's code

```
backend/src/
  main.ts              boots Nest, mounts Swagger at /docs, listens on PORT
  setup-app.ts         helmet, CORS, validation, Redis sockets (shared with the
                       e2e tests); setupDocs() for /docs
  app.module.ts        the module map, in layers
  health.controller.ts GET /health

  core/                plumbing; depends on no feature
    core.module.ts       global: AppConfig, PrismaService, ClubClock, JobLock
    app-config.ts        every env var, typed, checked at startup
    prisma.service.ts    the database client
    job-lock.ts          keeps a scheduled job to one copy of the API
    club-clock.ts        "a day" = the club's calendar day (CLUB_TIMEZONE)
    decorators.ts        @Public(), @Roles(), @CurrentUser()
    prisma-errors.ts     a unique-index violation → 409 Conflict
    auth-user.ts, crypto.ts, email.ts, number.ts, parse-date.pipe.ts

  auth/                sign-in, refresh, sign-out; AccessGuard and RateLimitGuard on every route
  realtime/            Socket.IO: tells clients what changed (global);
                       redis-io.adapter.ts shares events between API copies

  users/               members and admins            /admin/users
  stalls/              stalls                        /admin/stalls
  horses/              horses, owners, stall moves   /admin/horses
  cameras/             cameras, YOLO keys            /admin/cameras
  media/               the relay: tickets, /media/auth, keeping it in sync
                       (relay-client.ts: the relay's control API, HTTP only)

  events/              what horses did               /ingest/*, /admin/horses/:id/events
  days/                a day, computed live          /admin/horses/:id/day
  reports/             finished days, filed nightly  /admin/horses/:id/reports

  me/                  the mobile app's reads        /me/...

  messages/            the admin Inbox: the contact  /contact, /me/support,
                       form and email to the club,   /admin/conversations,
                       answered through Brevo        /mail/* (Brevo webhooks)
                       (EMAIL_SETUP.md), and the
                       app's support chat, answered
                       in the app

  password-reset/      forgot password: a code emailed   /auth/forgot-password,
                       to the member, then a new         /auth/reset-password
                       password

  cli/create-admin.ts  creates the first admin on a server (node dist/cli/create-admin.js)
```

Each feature folder has the same parts: `*.module.ts` wires it,
`admin-*.controller.ts` is its HTTP surface, `*.service.ts` holds the logic
and the database calls, and `*.dto.ts` holds request validation and response
shapes. Pure logic with no database is kept in its own file so it can be
unit-tested: `days/day-summary.ts`, `days/event-data.ts`,
`events/event-check.ts` (is a detection storable), `reports/narrative.ts`,
`reports/report-draft.ts` (a day's report from its events) and
`users/languages.ts` (which languages a member may use).
`events/posture-chain.ts` is the one step of storing events that needs the
transaction: closing each open posture with the next.

Who uses whom (imports between folders; besides these, every folder uses
`core`):

```
auth      → users (login returns a UserDto)
users     → auth (ending sessions), realtime
realtime  → auth (checking socket tokens)
stalls    → cameras, realtime
horses    → realtime
cameras   → media, realtime
media     → (only core)
events    → cameras (key guard), days (event data), reports, realtime
days      → horses
reports   → days, horses, realtime
me        → users, horses, days, reports, media
```

No file imports itself back through others. `auth` and `users` use each
other's files, but only `UsersModule` imports `AuthModule`, so Nest's
modules have no cycle either.

### A request's path

```
HTTP request
  → gateway               picks a copy of the API; adds X-Forwarded-For
  → AccessGuard           Bearer access token → re-reads the user (deactivation applies at once)
                          @Public() routes skip it; @Roles(admin) narrows it
  → RateLimitGuard        300/min per member (RATE_LIMIT_PER_MINUTE), not per IP: phones on one
                          mobile network share an address. Sign-in: 10/min per email; refresh:
                          30/min per session; anything else anonymous: per IP. Ingest and /media skip it
  → ValidationPipe        DTO checks; unknown fields are rejected
  → controller → service → Prisma → Postgres
  → RealtimeService       after a write: emit to the affected users' rooms / the admins room
```

`/ingest/*` uses `CameraKeyGuard` (the `x-api-key` header) in place of a
user's token. `/media/auth` is public: the relay calls it, and the request
body says what is being asked.

## 4. What happens, flow by flow

### Signing in
1. `POST /auth/login` (app; any active account) or `/auth/admin/login`
   (admins only) checks the argon2 password hash.
2. Returns a 15-minute JWT **access token** and a 30-day opaque **refresh
   token**. Only the refresh token's SHA-256 is stored, in `refresh_tokens`.
3. `POST /auth/refresh` swaps a refresh token for a new pair and revokes the
   old one. Presenting a revoked token again counts as theft: every session
   of that user is ended.
4. Deactivating a user or resetting their password revokes their refresh
   tokens, sends `session.revoked`, and drops their sockets.

### Forgot password
1. `POST /auth/forgot-password {email}` emails a 6-digit code (valid 10
   minutes, in the member's language) and always answers 204, so it never
   says whether the address belongs to a member. Only the code's hash is
   stored, in `password_resets`: one row per member, a new code replaces the
   old. Five asks per 10 minutes per address.
2. `POST /auth/forgot-password/check {email, code}` tells the app the code is
   right before it shows the new-password step (204, or 400 wrong/expired).
3. `POST /auth/reset-password {email, code, password}` checks the code again,
   spends it, sets the password and ends every session, as an admin's reset
   does. Each check counts as an attempt; after 6 the code is thrown away.

### The app opens
1. `GET /me/horses`: the member's horses, in ring order.
2. A Socket.IO connection to `:3000` with `auth: { token }`. The gateway
   checks the token and joins the socket to `user:<id>` (plus `admins` for
   an admin). Sockets only receive. Every action still goes over REST.
3. Per horse: `GET /me/horses/:id/day` (the dashboard) and
   `/me/horses/:id/reports` (the folio). Someone else's horse returns 404,
   not 403, so horse ids cannot be probed.

### Live camera
1. Whenever an admin adds, edits or removes a camera, the API pushes it to
   the relay (`POST media:9997/v3/config/paths/replace/cam-<id>`). Every 30
   seconds it also compares the relay's list with the database and fixes
   any difference, so a restarted relay is back in sync within half a minute.
2. The app calls `GET /me/horses/:id/cameras` and gets one **ticket** per
   camera: a JWT naming the user and the camera, valid for 4 hours. The
   RTSP address, which may hold the camera's password, is never sent.
3. The app plays `<MEDIA_BASE_URL>/cam-<id>/index.m3u8` with
   `Authorization: Bearer <ticket>`. The gateway passes it to the relay.
4. For each new viewer the relay calls `POST api:3000/media/auth`. The API
   admits them only if the ticket is valid, the user is active, and they
   own the horse that is in that camera's stall right now (admins: any
   camera).
5. The relay pulls the camera over RTSP/TCP, repackages it without
   transcoding, and keeps the connection 5 minutes after the last viewer
   leaves.

### YOLO detections (ingest)
1. A pipeline posts up to 500 detections to `POST /ingest/events` with its
   camera's key. The key identifies the camera, and so the stall.
2. Each detection is validated (confidence ≥ `INGEST_MIN_CONFIDENCE`, at
   most 5 minutes in the future, `data` matching its kind) and credited to
   whichever horse was in the stall at `startedAt`, using
   `horse_stall_stays`.
3. Rows are stored in one transaction. A repeated `externalId` is skipped.
   An open posture is closed by the next one.
4. Afterwards: `horse.day.updated` goes to the owner and admins. If the
   detection belongs to a day that is already over, that day's report is
   rebuilt.
5. `POST /ingest/heartbeat` (and every ingest call) updates the camera's
   `lastSeenAt`, at most every 30 seconds. The admin website marks a key
   **Quiet** after 5 minutes without one.

### A horse's day and its reports
- **Today** is computed on every request from `horse_events`
  (`days/day-summary.ts`). Nothing is cached. Each figure is measured
  against its full-day target, and the wellness score is the plain average
  of the four (water, nutrition, activity, daily care), as the app shows them.
- **Finished days** are stored in `daily_reports`. At 00:00:30 club time
  (`ReportsScheduler`) yesterday's report is built for every horse. A late
  detection rebuilds its day. An admin can regenerate a report, or reword
  it; a reworded report is left alone by later automatic rebuilds.

### Admin edits
Each write in the admin website (users, stalls, horses, cameras, events,
reports) is followed by realtime events:

| Event | To | Means |
|---|---|---|
| `admin.changed {entity}` | admins | refetch that list |
| `stable.changed` | the horse's old and new owner | reload my horses |
| `horse.day.updated {horseId}` | owner, admins | refetch the day |
| `report.updated {horseId, date}` | owner, admins | refetch reports |
| `ingest.event` | admins | a detection arrived |
| `session.revoked` | that user | sign out |
| `messages.changed` | that member | support answered in their chat: refetch it |
| `support.typing` | that member | an admin is writing in their chat (shown for a few seconds) |
| `conversation.typing {conversationId}` | admins | the member is writing in that support chat |

The names are defined once in `realtime/realtime.events.ts`. The Flutter
app and the admin website listen for these exact strings.

## 5. Background work inside the API

| What | When | Where |
|---|---|---|
| Sync cameras to the relay | at startup (retried until the relay answers), then every 30 s | `media/media-relay.service.ts` |
| File yesterday's reports | 00:00:30 in `CLUB_TIMEZONE` | `reports/reports.scheduler.ts` |
| Email queued answers through Brevo's SMTP relay, retrying failures | right after each answer, and every 15 s | `messages/outbox.service.ts` |

All three run through `JobLock` (a lease row in `job_leases`, so no connection is held while a job runs), so with several
copies of the API each job runs on one copy only.

## 6. Scaling

| Part | How it grows | What makes that safe |
|---|---|---|
| API | More copies: `docker compose up -d --scale api=3` | It keeps no state of its own. The gateway finds every copy by DNS and takes turns. Redis delivers each Socket.IO event to whichever copy holds the socket. `JobLock` keeps timers to one copy. `migrate` runs once, before any copy starts. Both clients use WebSocket only, so no sticky sessions are needed. |
| Database | A bigger machine, or a managed Postgres later | Only `DATABASE_URL` changes. Each API copy opens a pool of 10 connections (`DATABASE_POOL_SIZE`, or `connection_limit` in the URL); with many copies, lower it so the total stays under Postgres's 100. |
| Live video | One relay per site | The relay opens each camera once, however many people watch, and the API's tickets decide who may watch. Upload bandwidth is roughly viewers × camera bitrate. For many remote viewers, a CDN can be put in front of `LIVE_SITE`. |
| Gateway | One per server | Caddy handles many thousands of connections. A load balancer or a second server comes before it ever limits. |

Rate limits are counted per member, but separately in each copy of the
API, so with N copies a member gets up to N times the limit. Redis-backed
counting can be added if that ever matters.

Beyond one server, the same images run unchanged on Docker Swarm or
Kubernetes: the state is in Postgres alone, and everything else can be
restarted or duplicated.

## 7. Keeping it running

**Status and logs.** `docker compose ps` shows each container's health.
`docker compose logs -f api` follows a container's logs. Each container
keeps at most 3 × 10 MB of logs, so disks don't fill up.

**Backups.** The database is the only thing worth backing up, and the
`backup` container does it by itself: a dump in `./backups` when it starts,
then every night at 03:00 club time, keeping `BACKUP_KEEP_DAYS` (14) days.
`docker compose logs backup` shows each one. Copy that folder off the
machine regularly: a backup on the same disk doesn't survive the disk.
Restoring is in [DEPLOYMENT.md](../DEPLOYMENT.md).

**Updating.** `git pull`, then the same `up -d --build` as for the first
start. `migrate` applies any new migrations, then the API restarts on the
new code. For no gap at all, scale the API to 2 first.

**Volumes.** `hcs-db` holds the data, and `caddy-data` holds the HTTPS
certificates (losing it means requesting them again, and Let's Encrypt
limits how often). `docker compose down` keeps both; `down -v` deletes
them.

**Changing secrets.** A new `JWT_ACCESS_SECRET` signs everyone out. A new
`MEDIA_SECRET` takes effect when the API restarts. A new `POSTGRES_PASSWORD`
does not change the existing database's password: change it with
`ALTER USER hcs PASSWORD '…'` as well.

**Hardening already in place.** The images run as an unprivileged user. Only
the gateway is reachable from outside. The database and Redis have no
internet access. `/docs` is off on a server. Rate limits are per member, and
password guessing is slowed per account. A bad setting stops the API at
startup with a clear message.

## 8. Ways to run it, and their limits

| Mode | Command | Live video? |
|---|---|---|
| Everything in Docker | `docker compose --profile demo up -d --build` | Yes |
| API with npm, database in Docker | `docker compose up -d db`, then `npm run start:dev` in `backend/` | No, see below |

Run only `db` in the second mode: the gateway would take port 3000 from the
npm API. The relay finds the API by its container name (`api:3000`), and the
API finds the relay's control API on `media:9997`, which is not published.
An API running on the host can't be reached by the relay, and can't reach
it either. To work on camera features, run the API in Docker
(`docker compose up -d --build api`).

## 9. Where to add things

- **A new admin resource**: a folder with `*.module.ts`,
  `admin-*.controller.ts` (`@Roles(Role.admin)`), `*.service.ts`,
  `*.dto.ts`. Register the module in `app.module.ts` in the right layer.
  Call `RealtimeService.adminChanged(...)` after writes.
- **A new environment variable**: a getter in `core/app-config.ts`, a check
  in its `onModuleInit` if it can be wrong, a line in `.env.example`, and
  the variable under `api: environment:` in `docker-compose.yml`.
- **A new scheduled job**: wrap it in `JobLock.run(...)`.
- **An admin on a server**: `docker compose run --rm api node dist/cli/create-admin.js`
  (`--reset-password` to get back into an account).
- **A new public address**: a block in `infra/gateway/Caddyfile` and its
  variable in the three compose files.
- **A new event kind**: the `EventKind` enum in `prisma/schema.prisma` (plus
  a migration), its parser in `days/event-data.ts`, and its place in
  `days/day-summary.ts` and `reports/narrative.ts`.
- **A new realtime event**: add it to `realtime/realtime.events.ts` and a
  method to `RealtimeService`, then listen for it in
  `lib/data/api/realtime_client.dart` and `admin/src/lib/realtime.tsx`.
