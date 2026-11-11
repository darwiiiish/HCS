#!/usr/bin/env python3
"""The server's vitals, for the admin website's Server health tab.

Runs on the host (not in a container), so it sees the whole machine and
Docker without the API ever getting the Docker socket. Every INTERVAL
seconds it writes OUT/health.json atomically; the API reads that file
through a read-only mount (docker-compose.yml, SERVER_HEALTH_DIR) and
serves it to admins at GET /admin/server-health.

    python3 collect.py --out /home/ubuntu/ops/health --env /home/ubuntu/apps/hcs/.env

Standard library only. Installed as a systemd service by install.sh.
"""

import argparse
import datetime as dt
import json
import os
import platform
import socket
import ssl
import subprocess
import time
from pathlib import Path

INTERVAL = 15  # seconds between samples
HISTORY_STEP = 60  # one history point a minute...
HISTORY_KEEP = 24 * 60  # ...for 24 hours
SLOW_EVERY = 600  # docker disk usage, updates, failed units
TLS_EVERY = 3600  # certificate expiry

# Interfaces that are Docker's plumbing, not traffic in and out of the box.
VIRTUAL_IFACES = ("lo", "veth", "docker", "br-", "virbr", "tun", "tailscale")


def read(path, default=""):
    try:
        return Path(path).read_text()
    except OSError:
        return default


def run(cmd, timeout=20):
    try:
        out = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout)
        return out.stdout if out.returncode == 0 else None
    except (OSError, subprocess.TimeoutExpired):
        return None


def env_file(path):
    """The few .env settings the collector needs (no shell expansion)."""
    values = {}
    for line in read(path).splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, _, value = line.partition("=")
        values[key.strip()] = value.strip().strip("'\"")
    return values


# ── Counters sampled twice, reported as rates ──────────────────────────────


def cpu_times():
    """[(busy, total)] for the whole CPU, then each core."""
    result = []
    for line in read("/proc/stat").splitlines():
        if not line.startswith("cpu"):
            break
        fields = [int(x) for x in line.split()[1:]]
        idle = fields[3] + (fields[4] if len(fields) > 4 else 0)  # idle + iowait
        total = sum(fields[:8])  # guest time is already inside user
        result.append((total - idle, total, fields[4] if len(fields) > 4 else 0))
    return result


def net_bytes():
    rx = tx = 0
    for line in read("/proc/net/dev").splitlines()[2:]:
        name, _, data = line.partition(":")
        name = name.strip()
        if name.startswith(VIRTUAL_IFACES):
            continue
        fields = data.split()
        rx += int(fields[0])
        tx += int(fields[8])
    return rx, tx


def disk_bytes():
    """Bytes read and written on whole disks (not partitions)."""
    disks = {p.name for p in Path("/sys/block").iterdir()
             if not p.name.startswith(("loop", "ram", "zram", "dm-"))}
    rd = wr = 0
    for line in read("/proc/diskstats").splitlines():
        fields = line.split()
        if len(fields) > 9 and fields[2] in disks:
            rd += int(fields[5]) * 512
            wr += int(fields[9]) * 512
    return rd, wr


# ── One-shot readings ──────────────────────────────────────────────────────


def memory():
    info = {}
    for line in read("/proc/meminfo").splitlines():
        key, _, value = line.partition(":")
        info[key] = int(value.split()[0]) * 1024
    total = info.get("MemTotal", 0)
    available = info.get("MemAvailable", 0)
    swap_total = info.get("SwapTotal", 0)
    swap_free = info.get("SwapFree", 0)
    return {
        "total": total,
        "available": available,
        "used": total - available,
        "cached": info.get("Cached", 0) + info.get("Buffers", 0),
        "usedFraction": (total - available) / total if total else 0,
        "swapTotal": swap_total,
        "swapUsed": swap_total - swap_free,
    }


def filesystems():
    seen, result = set(), []
    for line in read("/proc/mounts").splitlines():
        device, mount, kind = line.split()[:3]
        if not device.startswith("/dev/") or kind in ("squashfs", "efivarfs") or device in seen:
            continue
        if mount.startswith(("/snap", "/var/lib/docker", "/boot/efi")):
            continue
        seen.add(device)
        try:
            st = os.statvfs(mount)
        except OSError:
            continue
        total = st.f_blocks * st.f_frsize
        free = st.f_bavail * st.f_frsize
        used = total - st.f_bfree * st.f_frsize
        inodes = st.f_files
        result.append({
            "mount": mount,
            "device": device,
            "type": kind,
            "total": total,
            "used": used,
            "free": free,
            "usedFraction": used / (used + free) if used + free else 0,
            "inodesFraction": (inodes - st.f_ffree) / inodes if inodes else 0,
        })
    return result


def top_processes(count=8):
    out = run(["ps", "-eo", "pid,user,pcpu,pmem,rss,etimes,comm", "--sort=-pcpu", "--no-headers"])
    result = []
    for line in (out or "").splitlines()[:count]:
        pid, user, cpu, mem, rss, age, comm = line.split(None, 6)
        result.append({"pid": int(pid), "user": user, "cpu": float(cpu), "mem": float(mem),
                       "rss": int(rss) * 1024, "ageSeconds": int(age), "command": comm})
    return result


def size_to_bytes(text):
    """Docker's '12.3MiB' / '1.2GB' / '0B' → bytes."""
    text = text.strip()
    units = {"B": 1, "kB": 1e3, "KB": 1e3, "MB": 1e6, "GB": 1e9, "TB": 1e12,
             "KiB": 1024, "MiB": 1024**2, "GiB": 1024**3, "TiB": 1024**4}
    for unit in sorted(units, key=len, reverse=True):
        if text.endswith(unit):
            try:
                return int(float(text[: -len(unit)]) * units[unit])
            except ValueError:
                return 0
    return 0


def containers():
    ids = (run(["docker", "ps", "-aq"]) or "").split()
    if not ids:
        return []
    inspected = json.loads(run(["docker", "inspect", *ids]) or "[]")
    stats = {}
    for line in (run(["docker", "stats", "--no-stream", "--format", "{{json .}}"], 30) or "").splitlines():
        try:
            row = json.loads(line)
        except ValueError:
            continue
        mem_used, _, mem_limit = row.get("MemUsage", "").partition("/")
        net_in, _, net_out = row.get("NetIO", "").partition("/")
        blk_in, _, blk_out = row.get("BlockIO", "").partition("/")
        stats[row.get("Name")] = {
            "cpu": float(row.get("CPUPerc", "0%").rstrip("%") or 0),
            "memUsed": size_to_bytes(mem_used),
            "memLimit": size_to_bytes(mem_limit),
            "netIn": size_to_bytes(net_in), "netOut": size_to_bytes(net_out),
            "blockIn": size_to_bytes(blk_in), "blockOut": size_to_bytes(blk_out),
            "pids": int(row.get("PIDs") or 0),
        }
    result = []
    for c in inspected:
        name = c["Name"].lstrip("/")
        state = c.get("State", {})
        labels = c.get("Config", {}).get("Labels") or {}
        result.append({
            "name": name,
            "service": labels.get("com.docker.compose.service", name),
            "project": labels.get("com.docker.compose.project"),
            "image": c.get("Config", {}).get("Image"),
            "state": state.get("Status"),  # running, exited, restarting...
            "health": (state.get("Health") or {}).get("Status"),  # healthy, unhealthy, starting
            "exitCode": state.get("ExitCode"),
            "startedAt": state.get("StartedAt"),
            "restartCount": c.get("RestartCount", 0),
            "oomKilled": state.get("OOMKilled", False),
            **stats.get(name, {}),
        })
    result.sort(key=lambda c: (c["project"] or "~", c["service"]))
    return result


def docker_disk():
    out = run(["docker", "system", "df", "--format", "{{json .}}"], 60)
    result = []
    for line in (out or "").splitlines():
        try:
            row = json.loads(line)
        except ValueError:
            continue
        result.append({"type": row.get("Type"), "count": int(row.get("TotalCount") or 0),
                       "size": size_to_bytes(row.get("Size", "0B")),
                       "reclaimable": size_to_bytes((row.get("Reclaimable") or "0B").split()[0])})
    return result


def backups(folder):
    if not folder:
        return None
    path = Path(folder)
    try:
        dumps = sorted(path.glob("hcs-*.dump"), key=lambda p: p.stat().st_mtime)
    except OSError:
        return {"folder": folder, "error": "Cannot read the backup folder."}
    latest = dumps[-1] if dumps else None
    return {
        "folder": folder,
        "count": len(dumps),
        "totalSize": sum(p.stat().st_size for p in dumps),
        "latest": latest.name if latest else None,
        "latestSize": latest.stat().st_size if latest else None,
        "latestAt": iso(latest.stat().st_mtime) if latest else None,
    }


def certificate(host):
    try:
        context = ssl.create_default_context()
        with socket.create_connection((host, 443), timeout=8) as raw:
            with context.wrap_socket(raw, server_hostname=host) as tls:
                cert = tls.getpeercert()
        expires = ssl.cert_time_to_seconds(cert["notAfter"])
        issuer = dict(x[0] for x in cert.get("issuer", ()))
        return {"host": host, "ok": True, "expiresAt": iso(expires),
                "daysLeft": round((expires - time.time()) / 86400, 1),
                "issuer": issuer.get("organizationName") or issuer.get("commonName")}
    except Exception as error:  # noqa: BLE001 — any failure is the reading
        return {"host": host, "ok": False, "error": str(error)[:200]}


def endpoint(name, url, reachable_is_ok=False):
    """Fetches a public address the way a phone would; status and time taken."""
    import urllib.error
    import urllib.request
    started = time.time()
    try:
        request = urllib.request.Request(url, headers={"User-Agent": "hcs-health"})
        with urllib.request.urlopen(request, timeout=8) as response:
            status = response.status
    except urllib.error.HTTPError as error:
        status = error.code
    except Exception as error:  # noqa: BLE001
        return {"name": name, "url": url, "ok": False, "error": str(error)[:200]}
    ok = status < 500 if reachable_is_ok else 200 <= status < 400
    return {"name": name, "url": url, "ok": ok, "status": status,
            "ms": round((time.time() - started) * 1000)}


def endpoints(settings):
    # The relay answers 404 at its root; any answer means it is up.
    checks = [("API", settings.get("API_SITE"), "/health", False),
              ("Admin website", settings.get("ADMIN_SITE"), "/login", False),
              ("Live video relay", settings.get("LIVE_SITE"), "/", True),
              ("Landing site", settings.get("HEALTH_LANDING_SITE"), "/en", False)]
    return [endpoint(name, f"https://{host}{path}", lenient) for name, host, path, lenient in checks
            if host and "." in host]


def system_flags():
    failed = [line.split()[0] for line in
              (run(["systemctl", "--failed", "--no-legend", "--plain"]) or "").splitlines() if line.strip()]
    updates = security = None
    text = read("/var/lib/update-notifier/updates-available")
    for line in text.splitlines():
        words = line.strip().split()
        if words and words[0].isdigit():
            if "security" in line:
                security = int(words[0])
            elif "update" in line:
                updates = int(words[0])
    if text and updates is None:
        updates = 0
    return {
        "rebootRequired": Path("/var/run/reboot-required").exists(),
        "failedUnits": failed,
        "pendingUpdates": updates,
        "securityUpdates": security if security is not None else (0 if text else None),
    }


def ops(home):
    """The host's own jobs: is the schedule installed, and when did each last run."""
    home = Path(home)
    crontab = run(["crontab", "-l"]) or ""
    state = {}
    try:
        state = json.loads((home / "ops/state/watchdog.json").read_text())
    except (OSError, ValueError):
        pass
    offsite_ok = home / "ops/state/offsite-last-ok"
    return {
        "watchdog": {
            "scheduled": "hcs-watchdog" in crontab,
            "lastCheckAt": iso(state["checked"]) if state.get("checked") else None,
            "openProblems": sorted((state.get("open") or {}).values()),
        },
        "offsite": {
            "scheduled": "hcs-offsite-backup" in crontab,
            "configured": (home / "ops/offsite.env").exists(),
            "lastOkAt": iso(offsite_ok.stat().st_mtime) if offsite_ok.exists() else None,
        },
    }


def iso(epoch):
    return dt.datetime.fromtimestamp(epoch, dt.timezone.utc).isoformat()


def host_info():
    os_name = ""
    for line in read("/etc/os-release").splitlines():
        if line.startswith("PRETTY_NAME="):
            os_name = line.split("=", 1)[1].strip('"')
    model = ""
    for line in read("/proc/cpuinfo").splitlines():
        if line.startswith("model name"):
            model = line.split(":", 1)[1].strip()
            break
    return {"hostname": socket.gethostname(), "os": os_name, "kernel": platform.release(),
            "cpuModel": model, "cores": os.cpu_count()}


def temperatures():
    result = []
    for zone in Path("/sys/class/thermal").glob("thermal_zone*"):
        value = read(zone / "temp").strip()
        if value.lstrip("-").isdigit():
            result.append({"name": read(zone / "type").strip(), "celsius": int(value) / 1000})
    return result


# ── The loop ───────────────────────────────────────────────────────────────


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", required=True, help="folder to write health.json into")
    parser.add_argument("--env", help="the stack's .env, for its domains and backup folder")
    parser.add_argument("--once", action="store_true", help="write one sample and exit")
    args = parser.parse_args()

    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    target, history_file = out / "health.json", out / "history.json"

    try:
        history = json.loads(history_file.read_text())
    except (OSError, ValueError):
        history = []
    pending = []  # samples since the last history point, averaged into it

    slow, tls, slow_at, tls_at = {}, [], 0.0, 0.0
    info = host_info()
    prev = (time.time(), cpu_times(), net_bytes(), disk_bytes())
    time.sleep(1 if args.once else 2)

    while True:
        started = time.time()
        settings = env_file(args.env) if args.env else {}
        now, cpus, net, disk = time.time(), cpu_times(), net_bytes(), disk_bytes()
        elapsed = now - prev[0]

        def fraction(cur, old):
            busy, total = cur[0] - old[0], cur[1] - old[1]
            return max(0.0, min(1.0, busy / total)) if total > 0 else 0.0

        cpu = fraction(cpus[0], prev[1][0])
        iowait = (cpus[0][2] - prev[1][0][2]) / max(1, cpus[0][1] - prev[1][0][1])
        cores = [fraction(c, o) for c, o in zip(cpus[1:], prev[1][1:])]
        rates = {
            "netRx": (net[0] - prev[2][0]) / elapsed, "netTx": (net[1] - prev[2][1]) / elapsed,
            "diskRead": (disk[0] - prev[3][0]) / elapsed, "diskWrite": (disk[1] - prev[3][1]) / elapsed,
        }
        prev = (now, cpus, net, disk)

        if now - slow_at >= SLOW_EVERY or args.once:
            slow = {"dockerDisk": docker_disk(), "system": system_flags(), "ops": ops(Path.home())}
            slow_at = now
        if now - tls_at >= TLS_EVERY or args.once:
            hosts = [settings.get(k) for k in ("API_SITE", "LIVE_SITE", "ADMIN_SITE", "HEALTH_LANDING_SITE")]
            hosts += [h.strip() for h in settings.get("HEALTH_TLS_HOSTS", "").split(",")]
            tls = [certificate(h) for h in dict.fromkeys(h for h in hosts if h and "." in h)]
            tls_at = now

        mem = memory()
        fs = filesystems()
        root = next((f for f in fs if f["mount"] == "/"), fs[0] if fs else None)
        load = [float(x) for x in read("/proc/loadavg").split()[:3]]
        procs = read("/proc/loadavg").split()[3].split("/") if read("/proc/loadavg") else ["0", "0"]

        pending.append({"cpu": cpu, "mem": mem["usedFraction"],
                        "disk": root["usedFraction"] if root else 0, "load": load[0], **rates})
        if not history or now - history[-1]["t"] >= HISTORY_STEP:
            point = {k: round(sum(p[k] for p in pending) / len(pending), 4) for k in pending[0]}
            history.append({"t": int(now), **point})
            history = history[-HISTORY_KEEP:]
            pending = []
            tmp = history_file.with_suffix(".tmp")
            tmp.write_text(json.dumps(history, separators=(",", ":")))
            tmp.replace(history_file)

        report = {
            "version": 1,
            "collectedAt": iso(now),
            "intervalSeconds": INTERVAL,
            "host": info,
            "uptimeSeconds": float(read("/proc/uptime").split()[0]),
            "cpu": {"usedFraction": cpu, "iowaitFraction": max(0.0, iowait), "cores": cores,
                    "load": load, "runnable": int(procs[0]), "processes": int(procs[1])},
            "memory": mem,
            "filesystems": fs,
            "io": rates,
            "temperatures": temperatures(),
            "containers": containers(),
            "topProcesses": top_processes(),
            "backups": backups(settings.get("BACKUP_DIR")),
            "certificates": tls,
            "endpoints": endpoints(settings),
            **slow,
            "history": history,
        }
        tmp = target.with_suffix(".tmp")
        tmp.write_text(json.dumps(report, separators=(",", ":")))
        os.chmod(tmp, 0o644)
        tmp.replace(target)

        if args.once:
            return
        time.sleep(max(1.0, INTERVAL - (time.time() - started)))


if __name__ == "__main__":
    main()
