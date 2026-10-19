# HCS — Backend

The server side of HCS (Horse Care Stable): the API, the database, the
live-video relay, the admin website and everything needed to run them.

> **This is the `backend` branch.** It holds only the server side. The mobile
> app is on the `mobile` branch, and `main` has the whole project. See
> [Branches](#branches) before you merge anything.

---

## What is here

| Path | What it is | Built with |
|---|---|---|
| `backend/` | The API: accounts, horses, stalls, cameras, vision ingest, days, reports, live-video tickets, real-time events | NestJS 11, Prisma 6, PostgreSQL 17, Socket.IO, Redis |
| `backend/prisma/` | The database schema (`schema.prisma`), migrations, and the seed that creates the first admin | Prisma |
| `admin/` | The admin website, where club staff manage everything | Next.js 15, React 19, React Query, Tailwind 4 |
| `infra/gateway/` | The gateway, the only door into the system | Caddy |
| `infra/mediamtx/` | The live-video relay's settings, and a fake camera | MediaMTX |
| `docker-compose.yml` | Every container and how they connect | Docker Compose |
| `docker-compose.override.yml` | Development ports on your machine (loaded automatically) | |
| `docker-compose.prod.yml` | A real server: HTTPS on your domain names | |
| `start_backend.ps1` | Starts the whole stack on your machine | PowerShell |
| `.env.example` | The stack's settings; copy to `.env` | |
| `DEPLOYMENT.md` | Putting it on a real server, step by step | |
| `EMAIL_SETUP.md` | Switching on email (Amazon SES): the contact form, the Inbox, HCS@horsecaresolutions.com | |

```
 OUTSIDE                         GATEWAY (Caddy)            INSIDE (Docker)
 Mobile app ───┬─ REST + Socket.IO ─► :3000 ─────────────► api ──────► db (PostgreSQL)
               └─ live video (HLS) ─► :8888 ─────────────► media ──RTSP──► stall cameras
 Admin website ── pages ────────────► :3001 ─────────────► admin
 YOLO pipelines ── POST /ingest ────► :3000 ─────────────► api ──────► redis
```

Only the gateway is reachable from outside. Only the API touches the database.
After each write the API sends a Socket.IO "refetch" signal to whoever is
affected. The full design is in [backend/ARCHITECTURE.md](backend/ARCHITECTURE.md),
and you should read it before making larger changes.

---

## Getting started

**You need:** Docker Desktop (Compose v2) and Node.js 22 or newer.

**1. Start the stack** (from the repository root):

```powershell
.\start_backend.ps1          # API, database, relay, admin website, gateway
.\start_backend.ps1 -Demo    # plus a fake camera: rtsp://demo-camera:8554/stall
.\start_backend.ps1 -Down    # stop it all
```

On macOS or Linux: `cp -n .env.example .env && docker compose --profile demo up -d --build`.

The first run creates `.env`. Before real use, set `JWT_ACCESS_SECRET` and
`MEDIA_SECRET` in it to long random strings
(`node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`).

**2. Create the first admin** (once):

```powershell
# edit backend\.env (created by start_backend.ps1): set SEED_ADMIN_EMAIL, SEED_ADMIN_PASSWORD, SEED_ADMIN_NAME
cd backend; npm install; npm run seed; cd ..
```

**3. Open it:**

| What | Address |
|---|---|
| Admin website | http://localhost:3001 |
| API | http://localhost:3000 |
| API contract: every endpoint, try them live | http://localhost:3000/docs |
| Live video relay | http://localhost:8888 |
| PostgreSQL (this machine only) | `127.0.0.1:5432`, user `hcs`, password `hcs` |

---

## Everyday work

| Task | Command |
|---|---|
| Rebuild and restart after a code change | `.\start_backend.ps1` |
| Follow the API's logs | `docker compose logs -f api` |
| What is running, and is it healthy | `docker compose ps` |
| Database shell | `docker compose exec db psql -U hcs` |
| API with hot reload (no live video in this mode) | `docker compose up -d db`, then in `backend/`: `npm install`, `npx prisma migrate deploy`, `npm run start:dev` |
| Admin website with hot reload | in `admin/`: copy `.env.example` to `.env.local`, then `npm install`, `npm run dev` |
| Change the database schema | edit `backend/prisma/schema.prisma`, then `npx prisma migrate dev --name what_changed` in `backend/`, and commit the new migration folder |

Migrations are applied automatically when the stack starts.

### Tests

| What | Command |
|---|---|
| Unit tests (no database) | `cd backend && npm test` |
| End-to-end tests | `cd backend && npm run test:e2e` |
| Type checks | `cd backend && npm run lint`, `cd admin && npm run lint` |

The end-to-end tests boot the real API against their own database, which is
wiped between suites. Create it once:

```bash
docker compose exec db psql -U hcs -c "CREATE DATABASE hcs_test;"
cd backend
DATABASE_URL=postgresql://hcs:hcs@localhost:5432/hcs_test npx prisma migrate deploy
```

---

## How the API's code is organised

```
backend/src/
  main.ts, setup-app.ts   start-up: security headers, CORS, validation, /docs
  app.module.ts           every module, in layers
  core/                   shared plumbing: settings, database, club clock, job lock
  auth/                   sign-in, tokens, and the guards on every route
  realtime/               Socket.IO "refetch" events
  users/ stalls/ horses/ cameras/   what admins manage   (/admin/...)
  media/                  live-video tickets and keeping the relay in sync
  events/                 detections from the YOLO pipelines (/ingest) and admin corrections
  days/                   a horse's day, computed live
  reports/                daily reports, filed nightly at 00:15 club time
  me/                     what the mobile app reads (/me/...)
  cli/create-admin.ts     creates an admin on a server
```

Each feature folder has the same parts: `*.module.ts` wires it,
`*.controller.ts` is its HTTP surface, `*.service.ts` holds the logic and the
database calls, `*.dto.ts` validates requests and shapes responses. Rules with
no database (scoring a day, checking a detection, naming a report) sit in
their own files with unit tests next to them.

**Where to add things:**

| To add… | Do this |
|---|---|
| An admin endpoint | Controller, service and DTO in the feature's folder; `@Roles(Role.admin)`; call `RealtimeService.adminChanged(...)` after writes |
| A setting | A getter in `core/app-config.ts` (plus a check if it can be wrong), a line in `.env.example`, the variable in `docker-compose.yml` |
| A scheduled job | Wrap it in `JobLock.run(...)` so only one copy of the API runs it |
| A kind of detection | The `EventKind` enum and a migration, then `days/event-data.ts`, `days/day-summary.ts`, `reports/narrative.ts` |
| A real-time event | `realtime/realtime.events.ts` and a `RealtimeService` method; the app and the admin website listen for the exact name |

Changing what an endpoint returns? The mobile app reads it too
(`lib/data/api/` on the `mobile` branch), so keep old fields working, or
change both together.

---

## Settings

| File | Used by | Copy from |
|---|---|---|
| `.env` | The Docker stack | `.env.example` |
| `backend/.env` | The API run with npm, the seed, Prisma commands | `backend/.env.example` |
| `admin/.env.local` | The admin website run with `npm run dev` | `admin/.env.example` |

None are committed. The API checks its settings at start-up and refuses to
start, with a clear message, if one is missing or wrong.

---

## Branches

| Branch | Contains |
|---|---|
| `main` | The whole project; what gets released |
| `backend` (here) | Only the server side |
| `mobile` | Only the Flutter app |

Work on a branch off `backend`, open a pull request into `backend`, and when
it is ready, a pull request from `backend` into `main`. **Do not merge `main`
into `backend`**: that would bring the mobile app's files into this branch.
If a server fix lands on `main` directly, copy it here with
`git cherry-pick <commit>`.

---

## Further reading

| Document | For |
|---|---|
| [backend/ARCHITECTURE.md](backend/ARCHITECTURE.md) | Containers, networks, code layout, each flow, scaling, operations |
| [DEPLOYMENT.md](DEPLOYMENT.md) | A cloud server, the tunnel to the club's cameras, HTTPS, backups, updates |
| [EMAIL_SETUP.md](EMAIL_SETUP.md) | Amazon SES step by step: sending and receiving HCS@horsecaresolutions.com, the Inbox, the contact form |
| [backend/docs/vision-ingest.md](backend/docs/vision-ingest.md) | What a YOLO pipeline sends |
