# HCS — Horse Care Stable

HCS is a stable-management system for a horse club. It has three parts:

- **The mobile app** (Flutter). A member signs in and sees a 3D stable with
  their own horses. For each horse they get a live dashboard (water, feed,
  activity, care visits, behaviour), a live view of its stall camera, and a
  daily report.
- **The backend** (NestJS + PostgreSQL). One API that stores everything,
  takes in what the stall cameras' YOLO vision models detect, works out each
  horse's day, files a report every night, and streams live video through a
  media relay.
- **The admin website** (Next.js). Club staff create members, horses, stalls
  and cameras, and can correct or reword anything.

There is no sign-up: an admin creates every account.

---

## Contents

1. [Branches: where to work](#1-branches-where-to-work)
2. [What is in the repository](#2-what-is-in-the-repository)
3. [How the parts fit together](#3-how-the-parts-fit-together)
4. [Getting started](#4-getting-started)
5. [Everyday commands](#5-everyday-commands)
6. [Settings and secrets](#6-settings-and-secrets)
7. [Key ideas to know before changing code](#7-key-ideas-to-know-before-changing-code)
8. [Setting up a stable for the first time](#8-setting-up-a-stable-for-the-first-time)
9. [Troubleshooting](#9-troubleshooting)
10. [Further reading](#10-further-reading)

---

## 1. Branches: where to work

| Branch | Contains | Use it to |
|---|---|---|
| `main` | **The whole project**: backend, admin website, mobile app, deployment | See and run everything; this is what gets released |
| `backend` | Only the server side: `backend/`, `admin/`, `infra/`, the Docker files and `start_backend.ps1` | Work on the API, the database, the admin website or the deployment |
| `mobile` | Only the Flutter app: `lib/`, `test/`, `assets/`, the platform folders and the run scripts | Work on the app |

**The workflow**

1. Branch off `backend` or `mobile` for your change, depending on which side it
   touches (e.g. `git switch backend && git switch -c feature/stall-alerts`).
2. Open a pull request into that branch (`backend` or `mobile`).
3. When it is ready to release, open a pull request from `backend` (or
   `mobile`) into `main`. Only your new changes show up in it.

**One rule:** do not merge `main` *into* `backend` or `mobile`. Those
branches leave out the other side's files on purpose, and merging `main` into
them would bring those files back. If a fix lands on `main` directly, copy it
into the right branch with `git cherry-pick <commit>`.

A change that touches both sides (say, a new API field the app shows) goes
into each branch separately: the backend part into `backend`, the app part into
`mobile`, and both into `main`. Ship the backend first, because the app reads
what the API returns.

---

## 2. What is in the repository

| Path | What it is | Built with |
|---|---|---|
| `backend/` | The API: accounts, horses, stalls, cameras, vision ingest, days, reports, live video tickets, real-time events. Database schema and migrations in `backend/prisma/` | NestJS 11, Prisma 6, PostgreSQL 17, Socket.IO, Redis |
| `admin/` | The admin website | Next.js 15, React 19, React Query, Tailwind 4, hls.js |
| `lib/` | The mobile app's code | Flutter 3.47 (Dart 3.13), dio, socket_io_client |
| `test/` | The app's tests, with demo data in `test/fixtures/` and screenshot references in `test/goldens/` | flutter_test |
| `assets/` | The app's 3D stable (`models/`), sounds, fonts and images | |
| `android/`, `ios/`, `web/`, `windows/`, `macos/`, `linux/` | Flutter's per-platform projects | |
| `tool/` | Python scripts that rebuild the 3D stable and its renders from the Blender file | Blender + Python |
| `infra/gateway/` | The gateway: the one door into the system | Caddy |
| `infra/mediamtx/` | The live-video relay's settings, and a fake camera for testing | MediaMTX |
| `docker-compose.yml` | Every server container and how they connect | Docker Compose |
| `docker-compose.override.yml` | Development: which ports open on your machine (loaded automatically) | |
| `docker-compose.prod.yml` | A real server: HTTPS on your domain names | |
| `start_backend.ps1` | Starts the whole server side on your machine | PowerShell |
| `emulator.ps1`, `physical.ps1` | Run the app in a desktop phone frame, or on a phone over USB | PowerShell |
| `.env.example` | The settings the Docker stack needs; copy it to `.env` | |
| `DEPLOYMENT.md` | Putting the system on a real server, step by step | |
| `EMAIL_SETUP.md` | Switching on email (Amazon SES): the contact form, the Inbox, HCS@horsecaresolutions.com | |

---

## 3. How the parts fit together

```
 OUTSIDE                         GATEWAY (Caddy)            INSIDE (Docker)
                                 the only door
 Mobile app ───┬─ REST + Socket.IO ─► :3000 ─────────────► api ──────► db (PostgreSQL)
               └─ live video (HLS) ─► :8888 ─────────────► media ──RTSP──► stall cameras
 Admin website ── pages ────────────► :3001 ─────────────► admin
 YOLO pipelines ── POST /ingest ────► :3000 ─────────────► api ──────► redis (events between API copies)
```

- **Everything goes through the gateway.** The database, Redis and the cameras
  are never reachable from outside.
- **The API is the only thing that touches the database.** The app and the
  website only ever call the API.
- **Real time is "refetch" signals.** After every write, the API sends a
  Socket.IO event (for example `horse.day.updated`) to whoever is affected, and
  they fetch the new data over REST. Sockets never carry data or actions.
- **Live video goes through the relay.** Nobody connects to a camera
  directly. The API hands the app a short-lived ticket for one camera, and the
  relay asks the API whether each viewer may watch.

The full picture (containers, networks, request flow, scaling) is in
[backend/ARCHITECTURE.md](backend/ARCHITECTURE.md).

---

## 4. Getting started

### What you need

| Tool | Version | For |
|---|---|---|
| Docker Desktop (with Compose v2) | recent | Running the server side |
| Node.js | 22 or newer | The seed script, and working on the API or website outside Docker |
| Flutter | 3.47 (stable) | The mobile app |
| Android SDK and/or Xcode | | Running the app on a phone or emulator |

> **Note:** `emulator.ps1` and `physical.ps1` expect Flutter, the JDK and the
> Android SDK under `D:\dev\`. If yours are somewhere else, edit the four
> `$env:` lines at the top of both scripts, or just use `flutter run` (below).

### Step 1: start the server side (once per session)

On Windows, from the repository root:

```powershell
.\start_backend.ps1          # API, database, relay, admin website, gateway
.\start_backend.ps1 -Demo    # the same, plus a fake camera to test live video
.\start_backend.ps1 -Down    # stop it all
```

On macOS or Linux the same thing is:

```bash
cp -n .env.example .env
docker compose --profile demo up -d --build
```

The first run creates `.env` from `.env.example`. Before any real use, open
`.env` and replace `JWT_ACCESS_SECRET` and `MEDIA_SECRET` with long random
strings:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

When it is up:

| What | Address |
|---|---|
| API | http://localhost:3000 |
| API contract (every endpoint, try them live) | http://localhost:3000/docs |
| Admin website | http://localhost:3001 |
| Live video relay | http://localhost:8888 |
| PostgreSQL (this machine only) | `127.0.0.1:5432`, user `hcs`, password `hcs` |

### Step 2: create the first admin (once, ever)

```powershell
Copy-Item backend\.env.example backend\.env   # done for you by start_backend.ps1
# edit backend\.env: set SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD, SEED_ADMIN_NAME
cd backend; npm install; npm run seed; cd ..
```

Sign in to http://localhost:3001 with that email and password. Running the
seed again leaves an existing admin alone. On a server, use the command in
[DEPLOYMENT.md](DEPLOYMENT.md) step 5 instead.

### Step 3: run the mobile app

```powershell
.\emulator.ps1     # in Edge, inside a phone frame; talks to http://localhost:3000
.\physical.ps1     # on a phone over USB; tunnels the API and video with adb reverse
```

Or with plain Flutter:

```bash
flutter pub get
flutter run                                            # Android emulator: API at http://10.0.2.2:3000
flutter run --dart-define=API_BASE_URL=http://192.168.1.50:3000   # a phone on your Wi-Fi
```

Sign in with a **member** account. Create one in the admin website (Members),
give it a horse (Horses), and the horse appears in the app's stable.

The app needs two addresses, both given at build time:

| `--dart-define` | Default | Meaning |
|---|---|---|
| `API_BASE_URL` | `http://10.0.2.2:3000` on the Android emulator, `http://localhost:3000` elsewhere | The API (REST and Socket.IO) |
| `MEDIA_BASE_URL` | the API's host, port 8888 | The live-video relay |

A release build must be given both (see [DEPLOYMENT.md](DEPLOYMENT.md) step 8).

---

## 5. Everyday commands

**Server side**

| Task | Command |
|---|---|
| Start / stop everything | `.\start_backend.ps1` / `.\start_backend.ps1 -Down` |
| Rebuild after changing backend or admin code | `.\start_backend.ps1` (it always rebuilds) |
| Follow the API's logs | `docker compose logs -f api` |
| What is running, and is it healthy | `docker compose ps` |
| Open a database shell | `docker compose exec db psql -U hcs` |

**Working on the API with hot reload** (instead of the API in Docker; live
video does not work in this mode, see ARCHITECTURE.md §8):

```bash
docker compose up -d db          # only the database
cd backend
npm install
npx prisma migrate deploy
npm run start:dev                # http://localhost:3000
```

**Working on the admin website with hot reload:**

```bash
cd admin
cp .env.example .env.local
npm install
npm run dev                      # http://localhost:3001
```

**Changing the database schema:**

```bash
cd backend
# 1. edit prisma/schema.prisma
npx prisma migrate dev --name what_changed   # writes a migration and applies it
# 2. commit the new folder in prisma/migrations/
```

Migrations are applied automatically when the stack starts (the `migrate`
container).

**Tests**

| What | Command | Notes |
|---|---|---|
| App | `flutter test` | Screenshots are compared with `test/goldens/`; after a deliberate visual change run `flutter test --update-goldens` and check the new images |
| API unit tests | `cd backend && npm test` | No database needed |
| API end-to-end tests | `cd backend && npm run test:e2e` | Needs the database running and the `hcs_test` database (below) |
| Type checks | `cd backend && npm run lint`, `cd admin && npm run lint`, `flutter analyze` | |

Create the end-to-end test database once:

```bash
docker compose exec db psql -U hcs -c "CREATE DATABASE hcs_test;"
cd backend
DATABASE_URL=postgresql://hcs:hcs@localhost:5432/hcs_test npx prisma migrate deploy
```

(In PowerShell: `$env:DATABASE_URL="postgresql://hcs:hcs@localhost:5432/hcs_test"; npx prisma migrate deploy`.)

---

## 6. Settings and secrets

| File | Used by | Copy from |
|---|---|---|
| `.env` | The Docker stack (every container gets only what it needs; see `docker-compose.yml`) | `.env.example` |
| `backend/.env` | The API when run with npm, the seed script, Prisma commands | `backend/.env.example` |
| `admin/.env.local` | The admin website when run with `npm run dev` | `admin/.env.example` |

None of these files are committed (they are in `.gitignore`). Never commit
real secrets. Each setting is explained in its `.env.example` file and in
[backend/ARCHITECTURE.md](backend/ARCHITECTURE.md) §1 "Settings and secrets".
The API checks its settings when it starts, and refuses to start with a clear
message if one is missing or wrong.

---

## 7. Key ideas to know before changing code

### The data

- A **user** is a *member* (uses the app) or an *admin* (uses the website).
- A **horse** has at most one owner. A member can own any number of horses.
- A horse stands in at most one **stall**, and a stall holds at most one
  horse. Every move is recorded as a *stay*, so each detection is credited to
  whichever horse was in the stall at that moment.
- **Cameras** belong to stalls. Each has an RTSP address, and optionally a key
  for the YOLO pipeline that watches it.
- **Horse events** are what the pipelines detect: `drink`, `feed`,
  `activity`, `posture`, `care`. A horse's **day** (the dashboard) is computed
  from them on every request. A **daily report** is stored for each finished
  day, at 00:15 club time.
- A horse's "day" is the club's calendar day (`CLUB_TIMEZONE`), not UTC's.

Full schema: [backend/prisma/schema.prisma](backend/prisma/schema.prisma).

### Real-time events

Defined once in `backend/src/realtime/realtime.events.ts`. The app
(`lib/data/api/realtime_client.dart`) and the website
(`admin/src/lib/realtime.tsx`) listen for these exact names, so rename one
in all three places or none.

| Event | Sent to | The app / website then |
|---|---|---|
| `stable.changed` | the horse's old and new owner | reloads the member's horses |
| `horse.day.updated` | the owner and admins | refetches that horse's day |
| `report.updated` | the owner and admins | refetches the reports |
| `profile.changed` | the member | rereads their profile (e.g. allowed languages) |
| `session.revoked` | the member | signs out (deactivated, or password reset) |
| `admin.changed` | admins | refetches that list (users, horses, stalls…) |
| `ingest.event` | admins | shows a new detection |

### Live cameras

1. An admin gives a camera its RTSP address. The API registers it with the
   relay, and rechecks every 30 seconds.
2. The app asks for a ticket (`GET /me/horses/:id/cameras`) and plays
   `<MEDIA_BASE_URL>/cam-<id>/index.m3u8` with it.
3. The relay asks the API (`POST /media/auth`) whether that viewer may watch.
   Only the owner of the horse that is in that stall right now (or an admin)
   may.

The RTSP address, which can contain the camera's password, is never sent to
the app or the browser. The desktop browser preview shows a still picture
instead of video, because browsers other than Safari cannot play HLS without
a helper.

### Languages

The app speaks English, Arabic and Hebrew. Its words live in
`lib/l10n/app_en.arb` (the source) and `app_ar.arb` / `app_he.arb`.
`flutter gen-l10n` (run by every build) generates the Dart code. Add a word to
all three files. An admin chooses which languages each member may use.

### The 3D stable

`assets/models/horse_stable_ring.glb` is a ring of six bays, with six horse
coats (black, chestnut, pinto, dapple grey, grey, bay). The app turns the ring
like a carousel, so a member can have any number of horses. To add a coat:
add the material in the Blender file, rebuild the GLB with `tool/`, then
extend `HorseCoat` in `lib/models/horse.dart` and the `CoatPreset` enum in
`backend/prisma/schema.prisma`.

### Where to add things

| To add… | Do this |
|---|---|
| An API endpoint for the admin website | In the feature's folder in `backend/src/` (controller → service → DTO); see ARCHITECTURE.md §9 |
| A setting | A getter in `backend/src/core/app-config.ts`, a line in `.env.example`, and the variable in `docker-compose.yml` |
| A kind of detection | The `EventKind` enum (plus a migration), `backend/src/days/event-data.ts`, `day-summary.ts`, `reports/narrative.ts` |
| An app screen | `lib/screens/` (big screens get a folder of their parts), plus a route in `lib/navigation/` |
| A word in the app | All three `.arb` files in `lib/l10n/` |

---

## 8. Setting up a stable for the first time

1. Sign in to the admin website as the admin you seeded.
2. **Stalls & cameras**: add the stalls and their cameras with their RTSP
   addresses. Press **Watch live** to check that the relay can reach each
   one. Create a YOLO key for each camera a pipeline watches.
3. **Members**: create each member with a first password.
4. **Horses**: add each horse, with its owner, its stall and one of the six
   coats.
5. Give each YOLO pipeline its camera's key; the format it posts is in
   [backend/docs/vision-ingest.md](backend/docs/vision-ingest.md).

No camera yet? Start with `.\start_backend.ps1 -Demo` and give a camera the
address `rtsp://demo-camera:8554/stall`.

---

## 9. Troubleshooting

| Problem | Likely cause / fix |
|---|---|
| `start_backend.ps1` says the API is not answering | `docker compose logs -f api`. A bad setting in `.env` stops it with a message saying which |
| Port 3000, 3001, 5432 or 8888 already in use | Another program, or the API running with `npm run start:dev` at the same time as Docker. Stop one |
| The app cannot connect from a phone | On USB, use `physical.ps1`. On Wi-Fi, use your PC's address in `API_BASE_URL` and allow ports 3000 and 8888 in the firewall |
| The app signs in, but the stable is empty | That member owns no horses yet; give them one in the admin website |
| Live video never starts | The camera must be reachable from the Docker host; check it with **Watch live** in the admin website. Video does not work with the API running through npm |
| `npm run test:e2e` fails to connect | Start the database (`docker compose up -d db`) and create `hcs_test` (§5) |
| `flutter test` fails on screenshots only | A visual change; if it is deliberate, rerun with `--update-goldens` and look at the images |

---

## 10. Further reading

| Document | Read it for |
|---|---|
| [backend/ARCHITECTURE.md](backend/ARCHITECTURE.md) | How the backend is built: containers, networks, code layout, each flow, scaling, operations |
| [DEPLOYMENT.md](DEPLOYMENT.md) | Putting it on a cloud server, linking it to the club's cameras, HTTPS, backups, updates |
| [EMAIL_SETUP.md](EMAIL_SETUP.md) | Amazon SES step by step: sending and receiving HCS@horsecaresolutions.com, the Inbox, the contact form |
| [backend/docs/vision-ingest.md](backend/docs/vision-ingest.md) | What a YOLO pipeline sends, and how |
| http://localhost:3000/docs | Every API endpoint, with request and response shapes (while the stack runs) |
