# HCS — Mobile app

The members' app of HCS (Horse Care Stable). A member signs in and sees a 3D
stable with their own horses. For each horse they get a live dashboard
(water, feed, activity, care visits, behaviour), its stall camera live, and a
daily report they can share as a PDF. The app speaks English, Arabic and
Hebrew.

> **This is the `mobile` branch.** It holds only the Flutter app. The API it
> talks to is on the `backend` branch, and `main` has the whole project. See
> [Branches](#branches) before you merge anything.

---

## What is here

| Path | What it is |
|---|---|
| `lib/` | The app's code (layout below) |
| `test/` | Widget and logic tests; demo data in `test/fixtures/`, reference screenshots in `test/goldens/` |
| `assets/` | The 3D stable (`models/horse_stable_ring.glb`), sounds, fonts, images |
| `android/`, `ios/`, `web/`, `windows/`, `macos/`, `linux/` | Flutter's per-platform projects |
| `tool/` | Python scripts (most run inside Blender) that rebuild the 3D stable, its renders and sounds; each says how to run it at the top |
| `l10n.yaml` | Where the translations are, for `flutter gen-l10n` |
| `emulator.ps1` | Runs the app in Edge, inside a phone frame (device_preview) |
| `physical.ps1` | Runs the app on a phone plugged in over USB |

Built with Flutter 3.47 (stable channel, Dart 3.13): dio for REST,
socket_io_client for real-time signals, flutter_3d_controller for the 3D
stable, video_player for live video, and pdf/printing for shared reports.

---

## Getting started

**You need:** Flutter 3.47, plus the Android SDK and/or Xcode for phones.

**1. Have the backend running.** The app has no offline or demo mode: it
reads everything from the API. Check out the `backend` branch (or `main`) in
another folder and run `.\start_backend.ps1` there; its README explains it.
The API is then on http://localhost:3000 and live video on :8888.

**2. Have a member account with a horse.** In the admin website
(http://localhost:3001), create a member under Members and give them a horse
under Horses. Members cannot sign up in the app.

**3. Run the app:**

```powershell
flutter pub get
.\emulator.ps1     # Edge, in a phone frame; API at http://localhost:3000
.\physical.ps1     # a phone over USB; adb reverse tunnels :3000 and :8888 to this PC
```

> `emulator.ps1` and `physical.ps1` expect Flutter, the JDK and the Android
> SDK under `D:\dev\`. If yours are elsewhere, edit the four `$env:` lines at
> the top of both scripts, or use `flutter run` directly.

Or with plain Flutter:

```bash
flutter run                                                     # Android emulator: API at http://10.0.2.2:3000
flutter run --dart-define=API_BASE_URL=http://192.168.1.50:3000  # a phone on your Wi-Fi (allow ports 3000 and 8888 in the PC's firewall)
```

### The two addresses

| `--dart-define` | Default | Meaning |
|---|---|---|
| `API_BASE_URL` | `http://10.0.2.2:3000` on the Android emulator, `http://localhost:3000` elsewhere | The API: REST, and Socket.IO on the same address |
| `MEDIA_BASE_URL` | the API's host, port 8888 | The live-video relay |

Both must be the root of their host (no path such as `/api`). They are read
in `lib/data/api/api_config.dart`.

---

## How the code is organised

```
lib/
  main.dart          start-up: language, theme, sign-in, routes
  navigation/        the routes (app_routes.dart) and the router
  screens/           one file per screen; a bigger screen has a folder of its parts
    login*, session_gate.dart       sign-in, and choosing the first screen
    horse_selection*                the 3D stable ring
    horse_dashboard*                a horse's live day and camera
    horse_reports_screen.dart, reports/, daily_report*   the reports
  data/              where data comes from
    stable_repository.dart          the interface every screen depends on
    api/                            the real one: REST client, sessions, Socket.IO
  models/            plain data: Horse, HorseDay, HorseReport, Member, ...
  services/          app-wide state and helpers: sign-in, language, theme, tour, PDF, sounds
  controllers/       the live-camera player, the horse "translator"
  widgets/           shared pieces (nav bar, sheets, camera views, 3D viewer)
  theme/             colours, fonts, text styles
  config/            fixed values: the 3D scene's rig, club contact details
  l10n/              translations (.arb) and the code generated from them
  utils/             formatting
```

**The main rule:** screens depend on `StableRepository`
(`lib/data/stable_repository.dart`), never on the API directly.
`ApiStableRepository` is the real implementation, and the tests swap in
`test/fixtures/fixture_stable_repository.dart`. So a new kind of data needs a
method on the interface, its API implementation, and a fixture.

**Real time:** the API sends small "refetch" signals over Socket.IO
(`lib/data/api/realtime_client.dart`), for example `horse.day.updated`. The
app then reloads that data over REST. The event names must match the
backend's `backend/src/realtime/realtime.events.ts` exactly.

**Live video:** the app asks the API for a short-lived ticket per camera and
plays `<MEDIA_BASE_URL>/cam-<id>/index.m3u8` with it. The dashboard and its
full-screen view share one player (`lib/controllers/camera_player.dart`), and
it pauses while hidden. In the Edge preview you see a still picture instead,
because browsers other than Safari cannot play HLS without a helper. Use a
phone to test video.

---

## Everyday work

| Task | Command |
|---|---|
| Run the tests | `flutter test` |
| Check for problems | `flutter analyze` |
| Update reference screenshots after a deliberate visual change | `flutter test --update-goldens`, then look at the changed images in `test/goldens/` before committing |
| Regenerate translations | `flutter gen-l10n` (every build does it too) |

### Translations

The app's words are in `lib/l10n/app_en.arb` (the source), `app_ar.arb` and
`app_he.arb`. Add a new word to all three. Arabic and Hebrew are
right-to-left; check new screens in them. An admin decides which languages
each member may use, and the member picks one in the app.

### The 3D stable

`assets/models/horse_stable_ring.glb` is a ring of six bays, and the app turns
it like a carousel, so a member can own any number of horses. Each horse is
drawn in one of six coats (black, chestnut, pinto, dapple grey, grey, bay).
To add a coat: add the material in the Blender file, rebuild the GLB with the
scripts in `tool/`, then extend
`HorseCoat` in `lib/models/horse.dart`. The backend's `CoatPreset` enum must
get the same value.

### Release builds

```bash
flutter build appbundle --release \
  --dart-define=API_BASE_URL=https://api.club.com \
  --dart-define=MEDIA_BASE_URL=https://live.club.com
flutter build ipa --release \
  --dart-define=API_BASE_URL=https://api.club.com \
  --dart-define=MEDIA_BASE_URL=https://live.club.com
```

Upload the `.aab` to Google Play and the `.ipa` to App Store Connect. The
server side of a release is in `DEPLOYMENT.md` on the `backend` branch.

---

## Troubleshooting

| Problem | Likely cause / fix |
|---|---|
| Cannot sign in, or "cannot reach the server" | The backend is not running, or `API_BASE_URL` points at the wrong machine |
| Signed in, but the stable is empty | That member owns no horses yet; give them one in the admin website |
| Works on the PC, not on the phone | Use `physical.ps1` over USB, or your PC's Wi-Fi address with the firewall open on 3000 and 8888 |
| Camera shows a still picture | Expected in the Edge preview; video plays on Android and iOS |
| `flutter test` fails only on screenshots | A visual change; if deliberate, rerun with `--update-goldens` and check the images |

---

## Branches

| Branch | Contains |
|---|---|
| `main` | The whole project; what gets released |
| `backend` | Only the server side (API, database, admin website, deployment) |
| `mobile` (here) | Only the Flutter app |

Work on a branch off `mobile`, open a pull request into `mobile`, and when it
is ready, a pull request from `mobile` into `main`. **Do not merge `main` into
`mobile`**: that would bring the server's files into this branch. If an app
fix lands on `main` directly, copy it here with `git cherry-pick <commit>`.

A feature that needs a new API field is two changes: the API part on
`backend`, the app part here. Release the backend first, since the app reads
what the API returns.
