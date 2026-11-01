// Stress test for the HCS API, run inside the private docker network.
// node load.mjs <members> <seconds>
import { io } from 'socket.io-client';

const API = process.env.API ?? 'http://stress-api:3000';
const MEMBERS = Number(process.argv[2] ?? 100);
const SECONDS = Number(process.argv[3] ?? 120);
const ADMIN = { email: 'admin@stress.test', password: 'stress-admin-password' };
const PASSWORD = 'member-password-1';

// ── Measuring ────────────────────────────────────────────────────────────
const stats = new Map(); // name -> { ms: [], codes: {} }
function record(name, ms, code) {
  let s = stats.get(name);
  if (!s) stats.set(name, (s = { ms: [], codes: {} }));
  s.ms.push(ms);
  s.codes[code] = (s.codes[code] ?? 0) + 1;
}
let ip = 0;
async function call(name, method, path, { token, body, headers = {}, expect } = {}) {
  const t = performance.now();
  let status = 0, json = null;
  try {
    const res = await fetch(API + path, {
      method,
      headers: {
        ...(body ? { 'content-type': 'application/json' } : {}),
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        // Each simulated phone comes from its own address, as on the gateway.
        'x-forwarded-for': headers.ip ?? `10.9.${(ip >> 8) & 255}.${ip++ & 255}`,
        ...headers,
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    status = res.status;
    const text = await res.text();
    json = text ? JSON.parse(text) : null;
  } catch (e) {
    status = 'ERR:' + (e.cause?.code ?? e.message).slice(0, 30);
  }
  record(name, performance.now() - t, status);
  if (expect && status !== expect) throw new Error(`${name} -> ${status} ${JSON.stringify(json)?.slice(0, 200)}`);
  return { status, json };
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pick = (xs) => xs[Math.floor(Math.random() * xs.length)];
const pct = (xs, p) => xs[Math.min(xs.length - 1, Math.floor(p * xs.length))];
async function pool(items, n, fn) {
  const out = [];
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => {
    while (i < items.length) { const k = i++; out[k] = await fn(items[k], k); }
  }));
  return out;
}
function report(title) {
  console.log(`\n=== ${title}`);
  console.log('endpoint'.padEnd(34), 'count'.padStart(6), 'p50'.padStart(7), 'p95'.padStart(7), 'p99'.padStart(7), 'max'.padStart(7), ' status codes');
  for (const [name, s] of [...stats].sort()) {
    const ms = s.ms.sort((a, b) => a - b);
    const f = (v) => `${v.toFixed(0)}ms`.padStart(7);
    console.log(name.padEnd(34), String(ms.length).padStart(6), f(pct(ms, 0.5)), f(pct(ms, 0.95)), f(pct(ms, 0.99)), f(ms.at(-1)), ' ', JSON.stringify(s.codes));
  }
  stats.clear();
}

// ── Setting up a stable through the admin API ────────────────────────────
const admin = (await call('admin login', 'POST', '/auth/admin/login', { body: ADMIN, expect: 200 })).json.accessToken;
const A = { token: admin };
const t0 = performance.now();
const members = await pool([...Array(MEMBERS).keys()], 10, async (i) => {
  const user = (await call('admin: create member', 'POST', '/admin/users', { ...A, body: {
    email: `member${i}@stress.test`, fullName: `Member ${i}`, role: 'member', password: PASSWORD, languages: ['en', 'ar', 'he'],
  }, expect: 201 })).json;
  const stall = (await call('admin: create stall', 'POST', '/admin/stalls', { ...A, body: { code: `S${i}` }, expect: 201 })).json;
  const horse = (await call('admin: create horse', 'POST', '/admin/horses', { ...A, body: {
    name: `Horse ${i}`, breed: 'Arabian', birthYear: 2015, heightHands: 15.2, discipline: 'Endurance',
    coat: 'Chestnut', coatPreset: 'chestnut', ownerId: user.id, stallId: stall.id,
  }, expect: 201 })).json;
  const camera = (await call('admin: create camera', 'POST', '/admin/cameras', { ...A, body: {
    stallId: stall.id, name: `cam ${i}`, streamUrl: `rtsp://camera-${i}.invalid/stream`,
  }, expect: 201 })).json;
  const key = (await call('admin: camera key', 'POST', `/admin/cameras/${camera.id}/key`, { ...A, expect: 201 })).json.apiKey;
  return { i, email: user.email, userId: user.id, horseId: horse.id, cameraId: camera.id, key };
});
console.log(`set up ${members.length} members, stalls, horses, cameras in ${((performance.now() - t0) / 1000).toFixed(1)}s`);

const day = 24 * 3600e3;
function eventsFor(cam, n, startMs, stepMs = 9 * 60e3, tag = '') {
  const kinds = ['drink', 'feed', 'activity', 'posture', 'away'];
  return Array.from({ length: n }, (_, j) => {
    const kind = kinds[j % kinds.length];
    const s = startMs + j * stepMs;
    const data = kind === 'activity' ? { place: 'stall' } : kind === 'posture' ? { posture: pick(['standing', 'lying_down']) } : {};
    return { kind, startedAt: new Date(s).toISOString(), ...(kind === 'posture' ? {} : { endedAt: new Date(s + stepMs / 2).toISOString() }),
      confidence: 0.9, externalId: `${tag}${cam.cameraId}-${s}-${kind}`, data };
  });
}
// 400 detections per camera, packed between the horse arriving and now.
const placedAt = Date.now() + 500; // every horse is in its stall by now
await sleep(Math.max(0, placedAt + 400 * 40 + 1000 - Date.now()));
const t1 = performance.now();
await pool(members, 10, async (cam) => {
  const all = eventsFor(cam, 400, placedAt, 40);
  for (let k = 0; k < all.length; k += 100) {
    await call('ingest: events batch (100)', 'POST', '/ingest/events', { headers: { 'x-api-key': cam.key }, body: { events: all.slice(k, k + 100) }, expect: 200 });
  }
});
console.log(`ingested ${members.length * 400} events in ${((performance.now() - t1) / 1000).toFixed(1)}s`);
report('setup');

// ── Correctness under concurrency ───────────────────────────────────────
const checks = [];
{
  // The same batch sent 5 times at once is stored once.
  const cam = members[0];
  const batch = eventsFor(cam, 20, placedAt, 40, 'dup-');
  const res = await Promise.all(Array.from({ length: 5 }, () =>
    call('check: duplicate ingest', 'POST', '/ingest/events', { headers: { 'x-api-key': cam.key }, body: { events: batch } })));
  const accepted = res.reduce((a, r) => a + (r.json?.accepted ?? 0), 0);
  checks.push([`same 20 events sent 5x at once -> stored ${accepted} (want 20)`, accepted === 20]);
}
{
  // Five wrong passwords at once: deleting is held back, the account stays.
  const m = members[1];
  const tok = (await call('auth: login', 'POST', '/auth/login', { body: { email: m.email, password: PASSWORD }, expect: 200 })).json.accessToken;
  const res = await Promise.all(Array.from({ length: 5 }, () => call('check: delete wrong pw', 'DELETE', '/me', { token: tok, body: { password: 'nope' } })));
  const codes = res.map((r) => r.status).sort();
  const right = await call('check: delete while held', 'DELETE', '/me', { token: tok, body: { password: PASSWORD } });
  checks.push([`5 wrong delete passwords at once -> ${codes.join(',')}; right one then -> ${right.status} (want 403,403,429,429,429 then 429)`,
    codes.join() === '403,403,429,429,429' && right.status === 429]);
}
{
  // Two refreshes with one token at once: one wins; the other is reuse.
  const m = members[2];
  const s = (await call('auth: login', 'POST', '/auth/login', { body: { email: m.email, password: PASSWORD }, expect: 200 })).json;
  const res = await Promise.all([0, 1].map(() => call('check: refresh race', 'POST', '/auth/refresh', { body: { refreshToken: s.refreshToken } })));
  const codes = res.map((r) => r.status).sort();
  checks.push([`one refresh token used twice at once -> ${codes.join(',')} (want 200,401)`, codes.join() === '200,401']);
}
report('correctness checks');
for (const [what, ok] of checks) console.log(ok ? 'PASS' : 'FAIL', what);

// ── The load: members using the app, cameras posting, an admin working ──
const live = members.slice(3); // members 1-2 were used above
const stopAt = Date.now() + SECONDS * 1000;
let socketEvents = 0, socketsUp = 0, socketErrors = 0;
const today = new Date().toISOString().slice(0, 10);
const yesterday = new Date(Date.now() - day).toISOString().slice(0, 10);

async function member(m) {
  let s = (await call('auth: login', 'POST', '/auth/login', { body: { email: m.email, password: PASSWORD } })).json;
  if (!s?.accessToken) return;
  const socket = io(API, { auth: { token: s.accessToken }, transports: ['websocket'], reconnection: false });
  socket.on('connect', () => socketsUp++);
  socket.on('connect_error', () => socketErrors++);
  socket.onAny(() => socketEvents++);
  await call('me: devices (push)', 'PUT', '/me/devices', { token: s.accessToken, body: { token: `fcm-${m.i}-${Math.random()}`, platform: 'android' } });
  let n = 0;
  while (Date.now() < stopAt) {
    const T = { token: s.accessToken };
    const r = Math.random();
    if (r < 0.15) await call('me: horses', 'GET', '/me/horses', T);
    else if (r < 0.35) await call('me: horse day (today)', 'GET', `/me/horses/${m.horseId}/day`, T);
    else if (r < 0.45) await call('me: horse day (yesterday)', 'GET', `/me/horses/${m.horseId}/day?date=${yesterday}`, T);
    else if (r < 0.52) await call('me: reports', 'GET', `/me/horses/${m.horseId}/reports`, T);
    else if (r < 0.60) {
      const tickets = (await call('me: camera tickets', 'GET', `/me/horses/${m.horseId}/cameras`, T)).json;
      const t = tickets?.[0];
      // The relay asks the API about each viewer.
      if (t) await call('media: relay auth (viewer)', 'POST', '/media/auth', { body: { action: 'read', path: t.path.split('/')[1], token: t.token, protocol: 'hls' } });
    }
    else if (r < 0.66) await call('me: vitals', 'GET', '/me/vitals', T);
    else if (r < 0.72) await call('me: support chat', 'GET', '/me/support', T);
    else if (r < 0.76) await call('me: support unread', 'GET', '/me/support/unread', T);
    else if (r < 0.79) await call('me: send support message', 'POST', '/me/support', { ...T, body: { message: `stress ${m.i} ${n}` } });
    else if (r < 0.84) await call('me: profile', 'GET', '/me', T);
    else if (r < 0.87) await call('app: version', 'GET', '/app/version');
    else if (r < 0.89) await call('me: language', 'PATCH', '/me/language', { ...T, body: { language: pick(['en', 'ar', 'he']) } });
    else if (r < 0.91) {
      const next = (await call('auth: refresh', 'POST', '/auth/refresh', { body: { refreshToken: s.refreshToken } })).json;
      if (next?.accessToken) s = next;
    }
    else await call('me: delete wrong password', 'DELETE', '/me', { ...T, body: { password: 'not-my-password' } });
    n++;
    await sleep(300 + Math.random() * 400); // ~2 requests a second, like a busy member
  }
  socket.close();
}

async function camera(cam) {
  let k = 0;
  while (Date.now() < stopAt) {
    await call('ingest: heartbeat', 'POST', '/ingest/heartbeat', { headers: { 'x-api-key': cam.key }, body: {} });
    if (k++ % 2 === 0) {
      const s = Date.now() - 5 * 60e3;
      await call('ingest: live event', 'POST', '/ingest/events', { headers: { 'x-api-key': cam.key }, body: { events: [
        { kind: 'posture', startedAt: new Date(s).toISOString(), confidence: 0.9, externalId: `${cam.cameraId}-live-${k}`, data: { posture: pick(['standing', 'lying_down']) } },
      ] } });
    }
    await call('ingest: config', 'GET', '/ingest/config', { headers: { 'x-api-key': cam.key } });
    await sleep(5000 + Math.random() * 2000);
  }
}

async function adminAtWork() {
  while (Date.now() < stopAt) {
    const r = Math.random();
    if (r < 0.25) await call('admin: users list', 'GET', '/admin/users', A);
    else if (r < 0.45) await call('admin: horses list', 'GET', '/admin/horses', A);
    else if (r < 0.65) {
      const convs = (await call('admin: conversations', 'GET', '/admin/conversations', A)).json;
      const c = Array.isArray(convs) ? convs[0] : convs?.items?.[0];
      if (c) await call('admin: reply to member', 'POST', `/admin/conversations/${c.id}/reply`, { ...A, body: { message: 'Thanks, we are on it.' } });
    }
    else if (r < 0.8) await call('admin: horse day', 'GET', `/admin/horses/${pick(members).horseId}/day`, A);
    else await call('admin: stalls', 'GET', '/admin/stalls', A);
    await sleep(500);
  }
}

console.log(`\nload: ${live.length} members (~2 req/s each), ${members.length} cameras, 1 admin, for ${SECONDS}s`);
const tl = performance.now();
await Promise.all([...live.map(member), ...members.map(camera), adminAtWork(), adminAtWork()]);
const secs = (performance.now() - tl) / 1000;
const total = [...stats.values()].reduce((a, s) => a + s.ms.length, 0);
const failed = [...stats.values()].reduce((a, s) => a + Object.entries(s.codes).filter(([c]) => c >= 500 || c.startsWith?.('ERR')).reduce((x, [, v]) => x + v, 0), 0);
report(`load (${total} requests in ${secs.toFixed(0)}s = ${(total / secs).toFixed(0)}/s; ${failed} server errors)`);
console.log(`sockets: ${socketsUp} connected, ${socketErrors} failed, ${socketEvents} live updates received`);
process.exit(0);
