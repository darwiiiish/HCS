# HCS — Horse Care Stable

A members' stable app. Each member opens the app to a 3D stable showing their
own horses. From there they open a live dashboard for each horse (water, feed,
activity, care visits, behaviour) and its daily reports. Club staff manage
everything from an admin website. The figures come from YOLO vision models
watching the stall cameras.

```
                                  ┌──────────── Docker ─────────────────────────────┐
 Flutter app (lib/) ──┐           │          ┌─► API (backend/) ──► PostgreSQL       │
 Admin website ───────┼─► Gateway ┼─ routes ─┼─► Media relay ──RTSP──► stall cameras│
 YOLO pipelines ──────┘   (Caddy) │          └─► Admin website (admin/)            │
                                  │  API ◄──► Redis (realtime between API copies)   │
                                  └─────────────────────────────────────────────────┘
```

Everything from outside goes through one gateway: REST and Socket.IO to the
API, live video to the relay, and pages to the admin website.

| Folder | What | Stack |
|---|---|---|
| `lib/`, `test/` | The mobile app | Flutter, dio, socket_io_client |
| `backend/` | The API, the database schema, ingest and reports | NestJS 11, Prisma 6, PostgreSQL 17, Socket.IO |
| `admin/` | The admin website | Next.js 15, React Query, Tailwind 4, hls.js |
| `infra/mediamtx/` | The media relay's configuration (and a fake camera) | MediaMTX |

How the containers connect, how the API's code is laid out and what happens
on each flow: [backend/ARCHITECTURE.md](backend/ARCHITECTURE.md). Putting it
on a server, step by step: [DEPLOYMENT.md](DEPLOYMENT.md).

## Data model

- A **user** is a member (signs in to the app) or an admin (signs in to the
  website). Admins create every account; the app has no sign-up.
- A **horse** has at most **one owner**, and a member can own any number of
  horses. Changing a horse's owner moves it from one member to the other.
- A horse stands in at most **one stall**, and a stall holds at most one
  horse. Each move is recorded, so a detection is credited to whichever horse
  was in the stall at that moment.
- **Cameras** belong to stalls. Each has the RTSP address of its feed, and
  optionally a key for the YOLO pipeline that watches it.
- **Horse events** are what the pipelines detect: drinks, feeds, activity,
  postures and care visits. A horse's day is computed from them as it
  happens. A **daily report** is filed for each finished day.

Full schema: [backend/prisma/schema.prisma](backend/prisma/schema.prisma).

## Real time

Every write goes through the API, which then tells connected clients what
changed. They refetch it.

| Event | Who gets it | The app… |
|---|---|---|
| `stable.changed` | the horse's owner (old and new) | reloads the horse list: the horse walks into or out of the yard; a changed coat is repainted |
| `horse.day.updated` | the owner and admins | refreshes the dashboard and today's report |
| `report.updated` | the owner and admins | refreshes the reports |
| `session.revoked` | the member | signs out (after deactivation or a password reset) |

## Live stall cameras

An admin gives each camera its RTSP address (Stalls & cameras). The owner of
the horse in that stall watches it live on the horse's dashboard. Moving the
horse, or handing it to another member, moves who can watch.

Nobody connects to a camera directly. The media relay (`media` in
docker-compose, MediaMTX) pulls a camera's feed only while someone is
watching, and keeps it for 5 minutes after the last viewer leaves. It serves
the feed as standard HLS (port 8888, through the gateway), a few seconds behind live. The
API registers every camera's RTSP address with the relay through the relay's
control API, which is only reachable inside docker-compose. It re-checks the
list every 30 seconds, so a relay restart repairs itself.

1. The app asks the API for a ticket (`GET /me/horses/:id/cameras`). The
   ticket is a short-lived token naming one camera. The response never
   contains the RTSP address, which may hold the camera's password.
2. The app plays `http://<relay>:8888/cam-<id>/index.m3u8` and sends the
   ticket as `Authorization: Bearer …`.
3. For each new viewer, the relay calls `POST /media/auth`. The API admits
   them only if the ticket's member owns the horse in that camera's stall at
   that moment.

The app plays each camera once. The dashboard and its full-screen view share
one player. It stops while the dashboard is covered or the app is in the
background, and when the member comes back it rejoins the feed at live
instead of resuming behind.

The camera must be reachable from the machine running the relay. Members'
phones only need to reach the relay. To try it without a camera, start the
fake one (`docker compose --profile demo up -d`). Then give a camera the
address `rtsp://demo-camera:8554/stall`.

## Running it locally

Prerequisites: Docker, Node 22+, Flutter.

The quickest way is to run everything in containers:

```bash
cp .env.example .env              # set JWT_ACCESS_SECRET and MEDIA_SECRET
cp backend/.env.example backend/.env   # set SEED_ADMIN_* (used by the seed below)
docker compose --profile demo up -d --build
cd backend && npm install && npm run seed   # the first admin (once)
```

All three addresses are the gateway; nothing else is published except
Postgres on `127.0.0.1:5432` and the relay's RTSP on `8554`:

| Service | Address |
|---|---|
| Admin website | http://localhost:3001 |
| API (contract at `/docs`) | http://localhost:3000 |
| Live camera relay (HLS) | http://localhost:8888 |

On a server, `docker-compose.prod.yml` serves the same three over HTTPS on
your domain names; see "Connecting the mobile app" and "Keeping it running"
in [backend/ARCHITECTURE.md](backend/ARCHITECTURE.md).

To work on the API or the admin website, run them with npm instead:

```bash
# 1. Database
docker compose up -d db

# 2. API (http://localhost:3000, contract at /docs)
cd backend
cp .env.example .env              # then set JWT_ACCESS_SECRET and SEED_ADMIN_*
npm install
npx prisma migrate deploy
npm run seed                      # creates the first admin from SEED_ADMIN_*
npm run start:dev

# 3. Admin website (http://localhost:3001)
cd admin
cp .env.example .env.local
npm install
npm run dev

# 4. App
.\emulator.ps1                    # desktop preview, API on localhost:3000
.\physical.ps1                    # USB phone; tunnels :3000 with adb reverse
flutter run --dart-define=API_BASE_URL=https://api.example.com   # any API
```

On the Android emulator the app's default API address is `http://10.0.2.2:3000`
(the host machine); everywhere else it is `http://localhost:3000`. The relay is
assumed to be on the same host, port 8888, unless you pass `MEDIA_BASE_URL`. A
release build must be given `API_BASE_URL` (and `MEDIA_BASE_URL` if the relay
is somewhere else).

Live video plays on Android and iOS (standard HLS; see the comment in
`infra/mediamtx/mediamtx.yml` for why not low-latency). The desktop browser preview
(`emulator.ps1`) shows the camera's still picture instead, because browsers
other than Safari cannot play HLS without a helper.


## Setting up a stable

1. Sign in to the admin website as the seeded admin.
2. **Stalls & cameras**: add the club's stalls and their cameras, each with
   its RTSP address. Use **Watch live** to check that the relay can reach it.
   Create a YOLO key for each camera that a pipeline watches.
3. **Members**: create each member with a first password.
4. **Horses**: add each horse. Pick its owner, its stall, and one of the six
   coats the 3D stable can draw.
5. Give each YOLO pipeline its camera's key (see
   [backend/docs/vision-ingest.md](backend/docs/vision-ingest.md)).

## The 3D stable

`assets/models/horse_stable_ring.glb` has six bays, and each bay's horse wears
one of six coats: black, chestnut, pinto, dapple grey, grey and bay. The app
treats the ring as a carousel. A member can have any number of horses. Each
step turns the next bay to the front and dresses it in the next horse's coat
(`StableStage.dress`). To add more coats, add materials to the .blend, rebuild
the GLB with `tool/`, and extend `HorseCoat` in `lib/models/horse.dart` and the
`CoatPreset` enum in the Prisma schema.

## Tests

```bash
flutter test                                   # app (fixtures in test/fixtures)
cd backend && npm test && npm run test:e2e     # API (e2e needs the hcs_test database)
```

Set up the e2e database once:

```bash
docker compose exec db psql -U hcs -c "CREATE DATABASE hcs_test;"
DATABASE_URL=postgresql://hcs:hcs@localhost:5432/hcs_test npx prisma migrate deploy
```
