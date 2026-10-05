# HCS — Horse Care Stable

A members' stable app. Each member opens the app to a 3D stable showing their
own horses. From there they open a live dashboard for each horse (water, feed,
activity, care visits, behaviour) and its daily reports. Club staff manage
everything from an admin website. The figures come from YOLO vision models
watching the stall cameras.

```
 YOLO pipelines ──x-api-key──► POST /ingest/events ─┐
                                                    ▼
 Admin website (admin/) ──REST──►  API (backend/) ──Prisma──► PostgreSQL
 Flutter app   (lib/)   ──REST──►        │
        ▲  ▲                             │ Socket.IO: tells clients what changed
        └──┴─────────────────────────────┘
```

| Folder | What | Stack |
|---|---|---|
| `lib/`, `test/` | The mobile app | Flutter, dio, socket_io_client |
| `backend/` | The API, the database schema, ingest and reports | NestJS 11, Prisma 6, PostgreSQL 17, Socket.IO |
| `admin/` | The admin website | Next.js 15, React Query, Tailwind 4 |

## Data model

- A **user** is a member (signs in to the app) or an admin (signs in to the
  website). Admins create every account; the app has no sign-up.
- A **horse** has at most **one owner**, and a member can own any number of
  horses. Changing a horse's owner moves it from one member to the other.
- A horse stands in at most **one stall**, and a stall holds at most one
  horse. Each move is recorded, so a detection is credited to whichever horse
  was in the stall at that moment.
- **Cameras** belong to stalls. **Vision sources** are the API keys the YOLO
  pipelines post with.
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

## Running it locally

Prerequisites: Docker, Node 22+, Flutter.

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
(the host machine); everywhere else it is `http://localhost:3000`. A release
build must be given `API_BASE_URL`.

Or run the whole stack in containers: `docker compose up -d --build`. This
needs `backend/.env`, and runs the migrations on start.

## Setting up a stable

1. Sign in to the admin website as the seeded admin.
2. **Stalls & cameras**: add the club's stalls, and a camera for each stall a
   pipeline watches.
3. **Members**: create each member with a first password.
4. **Horses**: add each horse. Pick its owner, its stall, and one of the six
   coats the 3D stable can draw.
5. **Vision sources**: create a key for each YOLO pipeline (see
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
