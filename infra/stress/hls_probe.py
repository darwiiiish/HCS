"""Watch one camera's HLS feed like a phone does and measure it.

Usage: python hls_probe.py <cams.json> <camera name> <seconds> <clock offset s>
clock offset = server clock - this PC's clock.
"""
import json, re, sys, time, statistics, urllib.request, urllib.parse, ssl
from datetime import datetime

cams = {c["name"]: c for c in json.load(open(sys.argv[1]))}
cam = cams[sys.argv[2]]
seconds = float(sys.argv[3])
offset = float(sys.argv[4])
base = "https://live.horsecaresolutions.com"
q = "?token=" + urllib.parse.quote(cam["key"])
ctx = ssl.create_default_context()


def get(url):
    t = time.time()
    with urllib.request.urlopen(url, context=ctx, timeout=15) as r:
        body = r.read()
        final = r.geturl()
    return body, time.time() - t, final


# The relay answers a new viewer with a redirect to its own session address.
master, dt, final = get(f"{base}/cam-{cam['camera_id']}/index.m3u8{q}")
print(f"master playlist {dt*1000:.0f} ms -> {final.split('?')[0]}")
variant = None
for line in master.decode().splitlines():
    if line and not line.startswith("#"):
        variant = urllib.parse.urljoin(final, line)
if variant is None:
    variant = final
print("variant:", variant.split("?")[0])

seen, ages, seg_times, seg_rates, poll_times, gaps = set(), [], [], [], [], []
last_new = None
target = None
end = time.time() + seconds
init_done = False
while time.time() < end:
    body, dt, _ = get(variant)
    poll_times.append(dt)
    text = body.decode()
    target = float(re.search(r"#EXT-X-TARGETDURATION:(\d+)", text).group(1))
    if not init_done:
        m = re.search(r'#EXT-X-MAP:URI="([^"]+)"', text)
        if m:
            get(urllib.parse.urljoin(variant, m.group(1)))
        init_done = True
    lines = text.splitlines()
    pdt = None
    segs = []
    for i, line in enumerate(lines):
        if line.startswith("#EXT-X-PROGRAM-DATE-TIME:"):
            pdt = datetime.fromisoformat(line.split(":", 1)[1].replace("Z", "+00:00")).timestamp()
        elif line.startswith("#EXTINF:"):
            dur = float(line[8:].split(",")[0])
            uri = lines[i + 1]
            segs.append((uri, pdt, dur))
            pdt = pdt + dur if pdt is not None else None
    for uri, start, dur in segs:
        if uri in seen:
            continue
        seen.add(uri)
        if len(seen) <= len(segs) and last_new is None and uri != segs[-1][0]:
            continue  # history already there when we joined
        now = time.time()
        if last_new is not None:
            gaps.append(now - last_new)
        last_new = now
        data, sdt, _ = get(urllib.parse.urljoin(variant, uri))
        seg_times.append(sdt)
        seg_rates.append(len(data) * 8 / max(sdt, 1e-3) / 1e6)
        if start is not None:
            # How old the newest frame is when this PC has it, on one clock.
            ages.append((time.time() + offset) - (start + dur))
    time.sleep(0.25)


def s(xs, f=1000, unit="ms"):
    if not xs:
        return "n/a"
    xs = sorted(xs)
    p95 = xs[int(0.95 * (len(xs) - 1))]
    return f"median {statistics.median(xs)*f:.0f}{unit}, p95 {p95*f:.0f}{unit}, max {xs[-1]*f:.0f}{unit}"


print(f"target duration {target}s, new segments {len(seg_times)}")
print("playlist poll   :", s(poll_times))
print("segment download:", s(seg_times))
print("segment speed   :", s(seg_rates, 1, " Mbit/s"))
print("gap between new segments:", s(gaps, 1, "s"))
print("newest frame age on arrival (server+network):", s(ages, 1, "s"))
long_gaps = [g for g in gaps if g > 2.5]
print(f"gaps over 2.5 s (would stall a player): {len(long_gaps)} {['%.1f' % g for g in long_gaps]}")
print(f"=> a phone that holds 3 x target ({3*target:.0f}s) behind live shows video about "
      f"{(statistics.median(ages) if ages else 0) + 3*target:.1f}s late")
