"""N phones watching one camera's HLS at once, each with its own kept-open
connection, polling like a player. Reports, over all viewers, how long
playlist and segment requests took, failures, and how far behind live
each new segment was when it arrived.

Usage: python hls_viewers.py <cams.json> <camera> <viewers> <seconds> <clock offset s>
"""
import json, sys, time, threading, statistics, urllib.parse, requests
from datetime import datetime

cam = {c["name"]: c for c in json.load(open(sys.argv[1]))}[sys.argv[2]]
viewers, seconds, offset = int(sys.argv[3]), float(sys.argv[4]), float(sys.argv[5])
lock = threading.Lock()
polls, segs, ages, errors, gaps = [], [], [], [], []


def viewer():
    s = requests.Session()
    try:
        r = s.get(f"https://live.horsecaresolutions.com/cam-{cam['camera_id']}/index.m3u8",
                  params={"token": cam["key"]}, timeout=15)
        r.raise_for_status()
        var = urllib.parse.urljoin(r.url, [l for l in r.text.splitlines() if l and not l.startswith("#")][0])
    except Exception as e:
        with lock: errors.append(f"join: {e}")
        return
    seen, last_new, end = None, None, time.time() + seconds
    while time.time() < end:
        try:
            t = time.time(); p = s.get(var, timeout=15); p.raise_for_status()
            with lock: polls.append(time.time() - t)
            lines = p.text.splitlines()
            pdt, items = None, []
            for i, l in enumerate(lines):
                if l.startswith("#EXT-X-PROGRAM-DATE-TIME:"):
                    pdt = datetime.fromisoformat(l.split(":", 1)[1].replace("Z", "+00:00")).timestamp()
                elif l.startswith("#EXTINF:"):
                    d = float(l[8:].split(",")[0]); items.append((lines[i + 1], pdt, d)); pdt = pdt + d if pdt else None
            new = [it for it in items if seen is not None and it[0] not in seen]
            seen = {it[0] for it in items} if seen is None else seen | {it[0] for it in items}
            for uri, start, d in new:
                now = time.time()
                if last_new:
                    with lock: gaps.append(now - last_new)
                last_new = now
                t = time.time(); g = s.get(urllib.parse.urljoin(var, uri), timeout=15); g.raise_for_status(); _ = g.content
                with lock:
                    segs.append(time.time() - t)
                    if start: ages.append(time.time() + offset - (start + d))
        except Exception as e:
            with lock: errors.append(str(e)[:120])
        time.sleep(0.5)


def s(xs, f=1000, u="ms"):
    if not xs: return "n/a"
    xs = sorted(xs); return f"median {statistics.median(xs)*f:.0f}{u}, p95 {xs[int(.95*(len(xs)-1))]*f:.0f}{u}, max {xs[-1]*f:.0f}{u}"


ts = [threading.Thread(target=viewer) for _ in range(viewers)]
for t in ts: t.start(); time.sleep(0.1)
for t in ts: t.join()
print(f"{viewers} viewers x {seconds:.0f}s: {len(polls)} playlist + {len(segs)} segment requests, {len(errors)} errors {errors[:3]}")
print("playlist :", s(polls)); print("segment  :", s(segs))
print("gap between new segments:", s(gaps, 1, "s"), f"| over 2.5s: {sum(g > 2.5 for g in gaps)}")
print("behind live on arrival  :", s(ages, 1, "s"))
