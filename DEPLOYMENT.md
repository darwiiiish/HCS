# Deploying H_C_S

Step by step, from an empty server to members signing in on their phones.
How the pieces fit together is in
[backend/ARCHITECTURE.md](backend/ARCHITECTURE.md).

## 0. The layout: a cloud server, linked to the club

```
 THE CLUB (private network)                          THE CLOUD SERVER (public)
 cameras 192.168.1.x ◄─RTSP─ link box ═══ encrypted tunnel ═══ media relay ─┐
                                                                            ├─ gateway ◄── members' phones
 YOLO box ── reads cameras locally,                            api ─────────┘    (HTTPS)   and the admin site
             posts detections ──── HTTPS ─────────────────────► api.club.com
```

- The cameras stay private. The relay on the server reaches them through
  an encrypted tunnel to a small always-on **link box** at the club (step
  1b). Nothing at the club is opened to the internet.
- The relay pulls each camera **once**, only while someone watches, so the
  club's upload carries about 1.2 Mbps per watched camera, however many
  members watch it. Members are served from the cloud.
- YOLO pipelines are best run **at the club**, next to the cameras: they
  read the video locally and send only small detection batches to
  `https://api.club.com`. No video crosses the internet for them.
- If the tunnel drops, live video shows "offline". Sign-in, dashboards,
  reports and ingest keep working.

## 1. The server

- Linux (Ubuntu 24.04 LTS is a good default). 2 CPUs, 4 GB RAM and 40 GB of
  disk are plenty for one club.
- **Choose a provider by its outgoing traffic, not its CPU.** Live video is
  what the server mostly sends: about 86 MB per member per 10 minutes
  watched. Providers that include several TB of traffic a month in the
  price (such as Hetzner or DigitalOcean) suit this. The big clouds (AWS,
  Google Cloud, Azure) charge for every GB sent and get expensive for
  video.
- Docker Engine with the Compose plugin:
  `curl -fsSL https://get.docker.com | sh`
- Keep connections at full speed between video segments. Linux slows a
  connection back down after each short pause, so every new 1-second
  segment downloaded slowly to phones:

  ```bash
  echo 'net.ipv4.tcp_slow_start_after_idle = 0' | sudo tee /etc/sysctl.d/60-hcs-video.conf
  sudo sysctl -p /etc/sysctl.d/60-hcs-video.conf
  ```
- Firewall: allow **80** and **443** (TCP, and UDP 443 for HTTP/3), plus
  SSH. Keep everything else closed. The tunnel needs no open port
  (Tailscale), or one UDP port (WireGuard, below).

## 1b. Link the server to the club's cameras

You need one always-on device **at the club, on the same network as the
cameras, wired rather than on Wi-Fi**: a Raspberry Pi 4/5, a mini PC, a NAS
that can run Tailscale, or a router with WireGuard built in. First note the
cameras' network, e.g. `192.168.1.0/24` (cameras at `192.168.1.x`).

### Option A: Tailscale (recommended: no ports to open at the club)

Tailscale builds the encrypted tunnel for you and works behind any club
router. The free plan covers this setup.

1. Create a Tailscale account at <https://login.tailscale.com>.
2. **On the link box** (Linux):
   ```bash
   curl -fsSL https://tailscale.com/install.sh | sh
   echo 'net.ipv4.ip_forward = 1' | sudo tee /etc/sysctl.d/99-tailscale.conf
   sudo sysctl -p /etc/sysctl.d/99-tailscale.conf
   sudo tailscale up --advertise-routes=192.168.1.0/24
   ```
3. **On the cloud server:**
   ```bash
   curl -fsSL https://tailscale.com/install.sh | sh
   sudo tailscale up --accept-routes
   ```
4. In the Tailscale admin console (Machines):
   - on the link box, **Edit route settings** → approve `192.168.1.0/24`;
   - on **both** machines, **Disable key expiry**, so the link doesn't stop
     after 180 days.
5. Check from the server: `ping 192.168.1.20` (a camera's address) answers.

Docker containers on the server use the host's routes, so the relay
reaches `192.168.1.x` through the tunnel with no change to the stack.

### Option B: WireGuard (no third-party service)

If the club's router supports WireGuard (MikroTik, OpenWrt, UniFi,
pfSense…), or the link box runs it, set up a WireGuard tunnel with the
server as one end:
- open one UDP port on the server (e.g. 51820) in its firewall;
- on the server, the club's peer gets `AllowedIPs = 10.100.0.2/32, 192.168.1.0/24`
  (so the server routes the camera network into the tunnel);
- on the club side, the server's peer gets `AllowedIPs = 10.100.0.1/32`,
  and traffic from the tunnel to the cameras is masqueraded (NAT), so the
  cameras need no route back.

### Either way

- The camera network must not overlap the server's own networks. Docker
  uses `172.17.0.0/16`–`172.31.0.0/16`, so a club network in those ranges
  needs renumbering, or Docker told to use other ranges. The usual
  `192.168.x.x` and `10.x.x.x` are fine.
- In the admin website, cameras keep their club addresses, e.g.
  `rtsp://user:pass@192.168.1.20:554/stream1`.
- Check that a camera answers from the server before going further, with
  ffmpeg's `ffprobe` (`sudo apt install ffmpeg`):
  `ffprobe rtsp://user:pass@192.168.1.20:554/stream1`.
- Once the stack is running (step 4), check the same from inside Docker,
  where the relay lives. The network is named after the folder you cloned
  into, `hcs_edge` here:
  `docker run --rm --network hcs_edge alpine ping -c 2 192.168.1.20`.
  If the host reaches the camera but this doesn't, the server's firewall is
  dropping traffic forwarded from Docker into the tunnel. Allow it through
  Docker's own chain, naming the tunnel's interface (`tailscale0` or `wg0`):
  `sudo iptables -I DOCKER-USER -o tailscale0 -j ACCEPT` (and make it
  survive reboots, e.g. with the `iptables-persistent` package).

## 2. Domain names

Create three DNS `A` records pointing at the server's public IP, e.g.:

| Name | For |
|---|---|
| `api.club.com` | the API (the app and the admin website call it) |
| `live.club.com` | live camera video |
| `admin.club.com` | the admin website |

Wait until `ping api.club.com` answers with the server's IP. Caddy needs
that to get the HTTPS certificates.

## 3. Settings

```bash
git clone <your repository> hcs && cd hcs
cp .env.example .env
```

Edit `.env`. Generate each secret with
`openssl rand -base64 48 | tr -d '/+=' | head -c 64`.

```ini
JWT_ACCESS_SECRET=<64 random characters>
MEDIA_SECRET=<64 different random characters>
POSTGRES_PASSWORD=<letters and digits only, 24+ characters>
CLUB_TIMEZONE=Africa/Cairo
API_SITE=api.club.com
LIVE_SITE=live.club.com
ADMIN_SITE=admin.club.com
```

Keep a copy of `.env` somewhere safe (a password manager). Without it,
existing backups can still be restored, but every member would have to
sign in again.

## 4. Start

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
docker compose -f docker-compose.yml -f docker-compose.prod.yml ps
```

All services should be `Up` (`healthy` where they have a check), and
`migrate` should show `Exited (0)`. The first start takes a few minutes to
build. Caddy gets the certificates within a minute of the names resolving;
`docker compose logs gateway` shows it.

To avoid repeating the two `-f` flags, put this in `.env`:
`COMPOSE_FILE=docker-compose.yml:docker-compose.prod.yml`. Then
`docker compose up -d --build` and every other command use both files. The
commands below assume this.

## 5. The first admin

```bash
docker compose run --rm api node dist/cli/create-admin.js
```

It asks for an email, a name and a password. Sign in at
`https://admin.club.com` with them. If the password is ever lost, run the
same command with `--reset-password` at the end.

## 6. Check it works

| Check | Expect |
|---|---|
| `https://api.club.com/health` | `{"status":"ok"}`, with a valid padlock |
| `http://api.club.com/health` | redirected to `https://` |
| `https://api.club.com/docs` | 404 (hidden on a server) |
| `https://admin.club.com` | the sign-in page |
| Admin website → Stalls & cameras → **Watch live** | the camera's picture (through the tunnel) |
| `docker compose logs backup` | `backup written: /backups/hcs-….dump` |

## 7. Set up the stable

In the admin website, in this order:
1. **Stalls & cameras**: each stall, and each camera with its RTSP address.
   Use **Watch live** to check that the relay can reach it. In each
   camera's own settings, set the keyframe (I-frame) interval to 1 second
   to keep live video about 3 seconds behind real time.
2. **Members**: each member, with a first password to give them.
3. **Horses**: each horse, with its owner, stall and coat.
4. For each camera a YOLO pipeline watches, **Create key**, and give the
   pipeline (at the club) the key and the API address
   (`https://api.club.com`); see
   [backend/docs/vision-ingest.md](backend/docs/vision-ingest.md).

## 8. The mobile app

The app always talks to the live server (https://api.horsecaresolutions.com
and https://live.horsecaresolutions.com, set in
`lib/data/api/api_config.dart`):

```bash
flutter build appbundle --release
flutter build ipa --release
```

The menu's Privacy policy row is built into every build: it opens the landing
site's `/en/privacy` (`/ar/privacy` when the app is in Arabic). Both stores also
ask for the address in their listing: `https://horsecaresolutions.com/privacy`
picks the language. `--dart-define=PRIVACY_POLICY_URL=<address>` points a build
somewhere else.

Members reach HCS from the app itself: **Request Access** on the sign-in page
files a message in the admin site's Inbox, and signed-in members chat with HCS
support (menu → Support). Neither needs a build setting.

Upload the `.aab` to Google Play and the `.ipa` to App Store Connect.

### Before the first store release

**Google Play**

1. Once: `.\tool\create_upload_key.ps1` makes the upload key outside the
   project and writes `android/key.properties` (git ignores both). Back up
   the `.jks` and its password. Without `key.properties`, `flutter build
   appbundle` stops with a message saying so, rather than make a bundle signed
   with the debug key, which Play refuses (an APK still builds, for
   `flutter run --release`).
2. Create the app in Play Console with Play App Signing on. The package name
   (`com.hcs.hcs_app`) cannot change after it is published.
3. Fill in the listing, the **Data safety** form, the content rating and the
   privacy policy address from [store/google-play/LISTING.md](store/google-play/LISTING.md):
   it has the text in English, Arabic and Hebrew, every form's answers, and
   the graphics in `store/google-play/graphics/`. (Data safety: name, email,
   support messages and a notification id; none sold, none for ads; the app
   uploads no video, it only shows the stall's.) A new personal developer
   account must first run a closed test (12 testers, 14 days); an
   organization account does not.
4. Reviewers cannot get past the sign-in without an account: give Play and
   Apple a demo member (with a horse and some days of data) under *App
   access* / *Review notes*.

**App Store** (needs a Mac with Xcode)

1. Apple Developer account, then in Xcode set the team on both targets
   (`Runner`, `NotificationService`). The extension needs its own App ID
   (`com.hcs.hcsApp.NotificationService`) and the Push Notifications
   capability on `Runner`.
2. Add `ios/Runner/GoogleService-Info.plist` (Firebase console, iOS app
   `com.hcs.hcsApp`) and upload the APNs key under Firebase → Cloud
   Messaging, or no notification reaches an iPhone.
3. `ios/Runner/PrivacyInfo.xcprivacy` is the app's privacy manifest; the
   **App Privacy** answers in App Store Connect must match it (name, email,
   support messages, device id; not tracking) and add the stall video.
4. Same demo member and review notes as for Google.

Members sign in with the email and password from step 7.

The app only knows the names, so moving to another server later only means
pointing the DNS records at it; members don't need an update.

## 9. Backups

The `backup` container writes a dump to `./backups` (in the `hcs` folder)
when it starts and every night at 03:00 club time, and keeps 14 days.
**Copy that folder off the server regularly**, for example with a nightly
`rclone copy ./backups remote:hcs-backups` or `rsync` to another machine.
A backup on the same disk doesn't survive the disk.

To restore a dump (this replaces the current data):

```bash
docker compose stop api backup
docker compose exec -T db pg_restore -U hcs -d hcs --clean --if-exists --no-owner < backups/hcs-2026-10-08_0300.dump
docker compose start api backup
```

## 10. Updating

```bash
git pull
docker compose up -d --build
```

`migrate` applies any new database changes before the new API starts. The
API is away for a few seconds while it restarts; the app reconnects by
itself. For no gap at all, run two copies first
(`docker compose up -d --scale api=2`).

If an update goes wrong, `git checkout <previous commit>` and run the same
command. A database change cannot be undone that way, so take a fresh dump
first: `docker compose restart backup` writes one immediately.

## 11. Day to day

| Task | Command |
|---|---|
| Is everything up? | `docker compose ps` |
| Follow the API's log | `docker compose logs -f api` |
| Restart one part | `docker compose restart api` |
| More API capacity | `docker compose up -d --scale api=3` |
| Disk use | `docker system df`, and `docker image prune` after updates |

### Server health tab

The admin website's **Server health** tab shows CPU, memory, disk, load,
network and disk I/O (with 24 hours of history), compact expandable container
rows and storage. Alerts still cover the database, API, backups and public
addresses. A notification at the top of the portal appears when a server
restart is required.

A small collector on the host (`infra/server-health/collect.py`, standard
Python, no Docker socket in any container) writes those readings to
`$SERVER_HEALTH_DIR/health.json` every 15 seconds; the API reads that
file through a read-only mount. Install it once, as the user that runs
Docker:

```bash
sudo infra/server-health/install.sh
```

It runs as the `hcs-health` systemd service (`systemctl status hcs-health`).
Without it the tab reports that the host collector is missing.

Install the restart button's host service once, before recreating the API:

```bash
sudo sh infra/server-health/install-control.sh
docker compose up -d --no-deps api
```

`hcs-server-control` exposes only status and a fixed, delayed reboot action
over `/run/hcs-server-control/control.sock`, mounted read-only into the API.
Its socket group defaults to GID 1000, matching the API's `node` user; set
`HCS_CONTROL_GROUP` when installing if that image uses another group.
Only authenticated admins can request a restart, with explicit confirmation,
and the host accepts it only while `/var/run/reboot-required` exists. A
confirmed request schedules a reboot after 15 seconds; the portal, API and
live video are temporarily unavailable during the restart. Installing or
reading the service does not schedule a reboot.

Worth adding: an outside uptime check (e.g. UptimeRobot, free) on
`https://api.club.com/health`, so someone is told when the site is down.

## 12. Email: HCS@horsecaresolutions.com and the Inbox

The admin website's **Inbox** collects everyone who contacts HCS: the
landing page's contact form, members writing from the app (menu →
**Messages**), and anyone emailing **HCS@horsecaresolutions.com**. Admins
answer there, and each answer is emailed from that address.

Brevo sends and receives the email. Until it is set up nothing breaks:
the form and the app still reach the Inbox, and the API logs who it would
have emailed. To switch it on, follow **[EMAIL_SETUP.md](EMAIL_SETUP.md)**
step by step (the Brevo account, DNS records, the two webhooks, `.env`,
and the checks to run).
