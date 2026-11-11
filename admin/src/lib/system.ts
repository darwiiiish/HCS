import {
  ago,
  bytes,
  type Container,
  level,
  type Level,
  LIMITS,
  pct,
  type ServerHealth,
  span,
} from './server-health';

// The System tab: every part of the platform as one box on a map, with its
// health worked out from GET /admin/server-health (the host collector's
// file, plus the checks the API makes itself).

/** `off`: not set up, or not watched. `none`: an outside party, no health. */
export type Status = Level | 'off' | 'none';

export interface SystemNode {
  id: string;
  lane: LaneId;
  title: string;
  /** What it is, in a few words. */
  role: string;
  status: Status;
  /** One line of numbers on the box. */
  metric?: string;
  /** Why it is not OK, when it is not. */
  reason?: string;
  /** What it does, for the details panel. */
  about: string;
  details: [string, string][];
  /** Extra rows for the details panel (e.g. each camera). */
  list?: { label: string; value: string; status: Status }[];
}

export interface SystemEdge {
  from: string;
  to: string;
  label: string;
}

export type LaneId = 'clients' | 'public' | 'gateway' | 'apps' | 'workers' | 'data' | 'outside' | 'host';

export const LANES: { id: LaneId; title: string; hint: string }[] = [
  { id: 'clients', title: 'Who connects', hint: 'Phones and browsers on the internet' },
  { id: 'public', title: 'Public addresses', hint: 'HTTPS names the world reaches' },
  { id: 'gateway', title: 'The door', hint: 'The only container open to the internet' },
  { id: 'apps', title: 'Applications', hint: 'Docker stack, edge network' },
  { id: 'workers', title: 'Video & AI', hint: 'Cameras and the pipelines that watch them' },
  { id: 'data', title: 'Data', hint: 'Private network: no internet in or out' },
  { id: 'outside', title: 'Outside services', hint: 'Third parties the stack calls' },
  { id: 'host', title: 'Server & upkeep', hint: 'The machine and the jobs that look after it' },
];

export const EDGES: SystemEdge[] = [
  { from: 'members-app', to: 'site-api', label: 'REST + live updates' },
  { from: 'members-app', to: 'site-live', label: 'live video (HLS)' },
  { from: 'admin-browser', to: 'site-admin', label: 'pages' },
  { from: 'admin-browser', to: 'site-api', label: 'REST + live updates' },
  { from: 'visitors', to: 'site-landing', label: 'the public website' },
  { from: 'site-api', to: 'gateway', label: 'HTTPS' },
  { from: 'site-live', to: 'gateway', label: 'HTTPS' },
  { from: 'site-admin', to: 'gateway', label: 'HTTPS' },
  { from: 'site-landing', to: 'gateway', label: 'HTTPS' },
  { from: 'gateway', to: 'api', label: 'every API request' },
  { from: 'gateway', to: 'media', label: 'live video' },
  { from: 'gateway', to: 'admin', label: 'admin pages' },
  { from: 'gateway', to: 'landing', label: 'static files' },
  { from: 'gateway', to: 'letsencrypt', label: 'gets and renews certificates' },
  { from: 'api', to: 'media', label: 'registers cameras' },
  { from: 'media', to: 'api', label: '"may this viewer watch?"' },
  { from: 'media', to: 'cameras', label: 'pulls RTSP while watched' },
  { from: 'vision', to: 'media', label: 'reads each camera' },
  { from: 'vision', to: 'api', label: 'posts detections & clips' },
  { from: 'admin', to: 'test-lab', label: 'Test Lab videos' },
  { from: 'api', to: 'db', label: 'all reads & writes' },
  { from: 'api', to: 'redis', label: 'live events between copies' },
  { from: 'backup', to: 'db', label: 'nightly dump' },
  { from: 'api', to: 'claude', label: 'VLM check' },
  { from: 'api', to: 'firebase', label: 'push notifications' },
  { from: 'api', to: 'brevo', label: 'email' },
  { from: 'collector', to: 'server', label: 'samples every 15 s' },
  { from: 'collector', to: 'api', label: 'health.json (read-only)' },
  { from: 'watchdog', to: 'brevo', label: 'alert emails' },
  { from: 'offsite', to: 'backup', label: 'copies dumps off the server' },
];

const ORDER: Record<Status, number> = { critical: 0, warning: 1, off: 2, ok: 3, none: 4 };

/** The worst of [statuses]; `off` and `none` count only when nothing else does. */
export function worst(...statuses: Status[]): Status {
  const real = statuses.filter((s) => s !== 'none');
  if (!real.length) return 'none';
  return real.reduce((a, b) => (ORDER[b] < ORDER[a] ? b : a));
}

export function buildSystem(data: ServerHealth): SystemNode[] {
  const host = data.host.available ? data.host : null;
  const containers = new Map<string, Container>(
    (host?.containers ?? []).filter((c) => !c.project || c.project === 'hcs').map((c) => [c.service, c]),
  );
  const services = data.services;
  const endpoint = (name: string) => host?.endpoints?.find((e) => e.name === name);
  const cert = (url?: string) => {
    if (!url || !host) return undefined;
    const name = new URL(url).host;
    return host.certificates.find((c) => c.host === name);
  };

  /** A container's status, reason and one line of numbers. */
  const box = (service: string, required = true) => {
    const c = containers.get(service);
    if (!host) return { status: 'off' as Status, reason: 'Host vitals unavailable', metric: undefined, rows: [] };
    if (!c)
      return {
        status: (required ? 'critical' : 'off') as Status,
        reason: `No ${service} container`,
        metric: 'not running',
        rows: [] as [string, string][],
      };
    let status: Status = 'ok';
    let reason: string | undefined;
    if (c.state !== 'running') {
      status = 'critical';
      reason = `Container is ${c.state}${c.exitCode ? ` (exit ${c.exitCode})` : ''}`;
    } else if (c.health === 'unhealthy') {
      status = 'critical';
      reason = 'Container health check is failing';
    } else if (c.oomKilled) {
      status = 'critical';
      reason = 'Ran out of memory';
    } else if (c.health === 'starting') {
      status = 'warning';
      reason = 'Still starting';
    }
    const up = c.state === 'running' ? `up ${span((Date.now() - Date.parse(c.startedAt)) / 1000)}` : c.state;
    const metric = c.cpu !== undefined ? `${c.cpu.toFixed(1)}% CPU · ${bytes(c.memUsed)} · ${up}` : up;
    const rows: [string, string][] = [
      ['Container', `${c.name} (${c.image})`],
      ['State', `${c.state}${c.health ? `, ${c.health}` : ''}`],
      ['Started', c.state === 'running' ? `${ago(c.startedAt)}` : '—'],
      ['Restarts', String(c.restartCount)],
    ];
    if (c.cpu !== undefined) {
      rows.push(['CPU', `${c.cpu.toFixed(1)}%`]);
      rows.push(['Memory', `${bytes(c.memUsed)}${c.memLimit ? ` of ${bytes(c.memLimit)}` : ''}`]);
      rows.push(['Network in / out', `${bytes(c.netIn)} / ${bytes(c.netOut)}`]);
    }
    return { status, reason, metric, rows };
  };

  /** A public address: does it answer, and how long has its certificate. */
  const site = (id: string, name: string, title: string, role: string, about: string): SystemNode => {
    const e = endpoint(name);
    const c = cert(e?.url);
    if (!host) return { id, lane: 'public', title, role, status: 'off', about, details: [], reason: 'Host vitals unavailable' };
    if (!e)
      return {
        id, lane: 'public', title, role, status: 'off', about, details: [],
        reason: 'Not checked (no domain set for it in .env)',
      };
    let status: Status = e.ok ? 'ok' : 'critical';
    let reason = e.ok ? undefined : `Unreachable: ${e.error ?? `HTTP ${e.status}`}`;
    if (c && !c.ok) {
      status = 'critical';
      reason = `Certificate check failed: ${c.error}`;
    } else if (c?.daysLeft !== undefined && status === 'ok') {
      const lvl: Level = c.daysLeft <= LIMITS.certDays.critical ? 'critical' : c.daysLeft <= LIMITS.certDays.warning ? 'warning' : 'ok';
      if (lvl !== 'ok') {
        status = lvl;
        reason = `Certificate expires in ${Math.floor(c.daysLeft)} days`;
      }
    }
    return {
      id, lane: 'public', title, role, status, reason, about,
      metric: e.ok ? `${e.status} · ${e.ms} ms${c?.daysLeft !== undefined ? ` · cert ${Math.floor(c.daysLeft)} d` : ''}` : 'down',
      details: [
        ['Checked', e.url],
        ['Answer', e.status ? `HTTP ${e.status}` : (e.error ?? '—')],
        ['Response time', e.ms !== undefined ? `${e.ms} ms` : '—'],
        ['Certificate', c?.ok ? `${c.issuer ?? 'valid'}, ${Math.floor(c.daysLeft ?? 0)} days left` : (c?.error ?? '—')],
      ],
    };
  };

  const nodes: SystemNode[] = [];

  // ── Who connects ──
  nodes.push(
    {
      id: 'members-app', lane: 'clients', title: 'Members’ app', role: 'Flutter · iOS & Android',
      status: 'none', about: 'Horse owners follow their horse: the dashboard, live video, clips, reports and messages.',
      details: [['Talks to', 'api. and live. addresses']],
    },
    {
      id: 'admin-browser', lane: 'clients', title: 'Admins', role: 'This website, in a browser',
      status: 'none', about: 'Club staff manage members, horses, stalls and cameras, and watch the monitor.',
      details: [['Talks to', 'admin. and api. addresses']],
    },
    {
      id: 'visitors', lane: 'clients', title: 'Visitors', role: 'Search engines & the public',
      status: 'none', about: 'Anyone who opens horsecaresolutions.com: the marketing site in English and Arabic.',
      details: [],
    },
  );

  // ── Public addresses ──
  nodes.push(
    site('site-api', 'API', 'api.', 'REST, WebSocket, /ingest', 'The API’s public address. The app, this website and the vision pipeline all reach the API through it.'),
    site('site-live', 'Live video relay', 'live.', 'HLS video', 'Live camera video, served by the media relay. Every viewer needs a ticket the API signs.'),
    site('site-admin', 'Admin website', 'admin.', 'This website', 'The admin website’s address.'),
    site('site-landing', 'Landing site', 'horsecaresolutions.com', 'Marketing site', 'The public website. Arabic browsers are sent to /ar, everyone else to /en.'),
  );

  // ── Gateway ──
  {
    const b = box('gateway');
    nodes.push({
      id: 'gateway', lane: 'gateway', title: 'Gateway', role: 'Caddy · HTTPS · load balancer',
      status: b.status, reason: b.reason, metric: b.metric,
      about: 'The only container with ports open to the internet (80, 443). It routes each address to its container, gets HTTPS certificates itself, and spreads API requests over every copy of the API.',
      details: b.rows,
    });
  }

  // ── Applications ──
  {
    const b = box('api');
    const loop = data.api.eventLoopDelayMs.p99;
    const slow = loop > 200;
    nodes.push({
      id: 'api', lane: 'apps', title: 'API', role: 'NestJS · REST · Socket.IO',
      status: worst(b.status, slow ? 'warning' : 'ok'),
      reason: b.reason ?? (slow ? `Slow: event loop p99 ${Math.round(loop)} ms` : undefined),
      metric: b.metric,
      about: 'Every read and write: members, horses, stalls, cameras, vitals, reports, messages, notifications, and the vision pipeline’s detections. Stateless, so it can run as several copies.',
      details: [
        ...b.rows,
        ['Process up', span(data.api.uptimeSeconds)],
        ['Node', data.api.node],
        ['Heap', `${bytes(data.api.heapUsedBytes)} of ${bytes(data.api.heapTotalBytes)}`],
        ['Event loop delay', `${data.api.eventLoopDelayMs.mean.toFixed(1)} ms mean, ${loop.toFixed(1)} ms p99`],
      ],
    });
  }
  {
    const b = box('media');
    const relay = services?.relay;
    let status = b.status;
    let reason = b.reason;
    if (relay?.configured && !relay.ok) {
      status = 'critical';
      reason = relay.error;
    }
    nodes.push({
      id: 'media', lane: 'apps', title: 'Media relay', role: 'MediaMTX · RTSP → HLS',
      status, reason,
      metric: relay?.configured && relay.ok ? `${relay.paths} camera paths · ${b.metric ?? ''}` : b.metric,
      about: 'Live video. It pulls a camera only while someone is watching it, and serves it as HLS. It asks the API whether each viewer may watch.',
      details: [
        ...b.rows,
        ['Control API', relay?.configured ? (relay.ok ? `answers in ${Math.round(relay.latencyMs ?? 0)} ms` : (relay.error ?? 'down')) : 'not set up'],
        ['Camera paths', relay?.configured && relay.ok ? String(relay.paths) : '—'],
      ],
    });
  }
  {
    const b = box('admin');
    nodes.push({
      id: 'admin', lane: 'apps', title: 'Admin website', role: 'Next.js',
      status: b.status, reason: b.reason, metric: b.metric,
      about: 'Serves this website’s pages. Their code runs in the browser and calls the API.',
      details: b.rows,
    });
  }
  {
    const e = endpoint('Landing site');
    nodes.push({
      id: 'landing', lane: 'apps', title: 'Landing site', role: 'Static files, served by the gateway',
      status: !host ? 'off' : e ? (e.ok ? 'ok' : 'critical') : 'off',
      reason: e && !e.ok ? 'The landing site does not answer' : !e ? 'Not checked (HEALTH_LANDING_SITE unset)' : undefined,
      metric: e?.ok ? `${e.ms} ms` : undefined,
      about: 'The marketing site, built from ~/apps/landing by scripts/deploy-server.sh into ~/apps/site, which the gateway serves as files. No container of its own.',
      details: [
        ['Source', '~/apps/landing (branch seo-aeo)'],
        ['Served from', '~/apps/site'],
        ['Deploy', 'scripts/deploy-server.sh, then scripts/indexnow.sh'],
      ],
    });
  }

  // ── Video & AI ──
  const cams = services?.cameras.ok ? services.cameras.list : [];
  const watched = cams.filter((c) => c.watched).length;
  {
    const b = box('vision', false);
    let status = b.status;
    let reason = b.reason;
    if (status === 'ok' && cams.length && watched < cams.length) {
      status = watched === 0 ? 'critical' : 'warning';
      reason = `${cams.length - watched} of ${cams.length} cameras not heard from in ${span(services!.cameras.ok ? services!.cameras.quietAfterSeconds : 300)}`;
    }
    nodes.push({
      id: 'vision', lane: 'workers', title: 'Vision', role: 'YOLO · OpenVINO on CPU',
      status, reason,
      metric: cams.length ? `${watched}/${cams.length} cameras live · ${b.metric ?? ''}` : b.metric,
      about: 'Watches every stall camera at about one frame a second: posture, eating, drinking, the horse leaving and returning, and care visits. Posts each to the API with a short clip.',
      details: b.rows,
      list: cams.map((c) => ({
        label: `${c.name}${c.stall ? ` · ${c.stall}` : ''}`,
        value: c.lastSeenAt ? `heard ${ago(c.lastSeenAt)}` : 'never heard from',
        status: c.watched ? 'ok' : 'warning',
      })),
    });
  }
  {
    const b = box('demo-camera', false);
    const simulated = cams.filter((c) => c.simulated).length;
    const noStream = cams.filter((c) => !c.hasStream).length;
    let status = cams.length ? b.status : 'off';
    let reason = b.reason;
    if (status === 'ok' && simulated === cams.length && cams.length) {
      status = 'warning';
      reason = `All ${cams.length} cameras are simulated by demo-camera; no real camera is connected`;
    } else if (status === 'ok' && noStream) {
      status = 'warning';
      reason = `${noStream} camera${noStream > 1 ? 's have' : ' has'} no stream address`;
    }
    nodes.push({
      id: 'cameras', lane: 'workers', title: 'Cameras', role: simulated ? 'Simulated by demo-camera' : 'Stall cameras over the tunnel',
      status, reason,
      metric: cams.length ? `${cams.length} cameras · ${simulated} simulated` : 'none set up',
      about: 'The stall cameras. Right now every camera points at the demo-camera container, which loops test videos (~/ops/test). Real cameras would be reached over a tunnel to the club.',
      details: b.rows,
      list: cams.map((c) => ({
        label: `${c.name}${c.stall ? ` · ${c.stall}` : ''}`,
        value: c.source ?? 'no stream',
        status: c.hasStream ? (c.simulated ? 'warning' : 'ok') : 'critical',
      })),
    });
  }
  {
    const b = box('test-lab', false);
    nodes.push({
      id: 'test-lab', lane: 'workers', title: 'Test Lab', role: 'Isolated video inference',
      status: b.status, reason: b.reason, metric: b.metric,
      about: 'Runs the vision model on videos admins upload in the Test Lab tab, apart from the live pipeline.',
      details: b.rows,
    });
  }

  // ── Data ──
  {
    const b = box('db');
    const db = data.database;
    const conn = db.connections;
    const connLevel = conn ? level(conn.total / conn.max, { warning: 0.7, critical: 0.9 }) : 'ok';
    nodes.push({
      id: 'db', lane: 'data', title: 'PostgreSQL', role: 'Postgres 17 · all the data',
      status: db.ok ? worst(b.status, connLevel) : 'critical',
      reason: !db.ok ? db.error : b.reason ?? (connLevel !== 'ok' ? 'Connections nearly used up' : undefined),
      metric: db.ok ? `${Math.round(db.latencyMs ?? 0)} ms · ${bytes(db.sizeBytes)} · ${conn?.total}/${conn?.max} conns` : 'not answering',
      about: 'Every member, horse, event, report and message. Only the API (and the backup) can reach it.',
      details: [
        ...b.rows,
        ['Version', db.version ?? '—'],
        ['Size', bytes(db.sizeBytes)],
        ['Query time', db.latencyMs !== undefined ? `${db.latencyMs.toFixed(1)} ms` : '—'],
        ['Cache hits', db.cacheHitFraction != null ? pct(db.cacheHitFraction) : '—'],
        ['Connections', conn ? `${conn.total} (${conn.active} active) of ${conn.max}` : '—'],
      ],
    });
  }
  {
    const b = box('redis');
    const r = services?.redis;
    const failing = r?.configured && !r.ok;
    nodes.push({
      id: 'redis', lane: 'data', title: 'Redis', role: 'Message bus · stores nothing',
      status: failing ? 'critical' : b.status,
      reason: failing ? r.error : b.reason,
      metric: r?.configured && r.ok ? `PING ${(r.latencyMs ?? 0).toFixed(1)} ms · ${b.metric ?? ''}` : b.metric,
      about: 'Carries live updates (Socket.IO) between copies of the API, so a change made on one copy reaches every phone.',
      details: b.rows,
    });
  }
  {
    const b = box('backup');
    const bk = host?.backups;
    let status = b.status;
    let reason = b.reason;
    let metric = b.metric;
    if (bk?.error) {
      status = 'critical';
      reason = bk.error;
    } else if (bk && !bk.latestAt) {
      status = 'critical';
      reason = 'No dumps found';
    } else if (bk?.latestAt) {
      const hours = (Date.now() - Date.parse(bk.latestAt)) / 3.6e6;
      const lvl: Level = hours >= LIMITS.backupHours.critical ? 'critical' : hours >= LIMITS.backupHours.warning ? 'warning' : 'ok';
      status = worst(status, lvl);
      if (lvl !== 'ok') reason = `Last dump ${Math.round(hours)} h ago`;
      metric = `last ${ago(bk.latestAt)} · ${bk.count} kept`;
    }
    nodes.push({
      id: 'backup', lane: 'data', title: 'Nightly backup', role: 'pg_dump at 03:00 · 14 days',
      status, reason, metric,
      about: 'Dumps the database every night at 03:00 club time into ~/backups/db/nightly and keeps 14 days.',
      details: [
        ...b.rows,
        ['Folder', bk?.folder ?? '—'],
        ['Latest', bk?.latest ? `${bk.latest} (${bytes(bk.latestSize)})` : '—'],
        ['Dumps kept', bk?.count !== undefined ? `${bk.count}, ${bytes(bk.totalSize)}` : '—'],
      ],
    });
  }

  // ── Outside services ──
  const integration = (id: string, title: string, role: string, about: string, i?: { configured: boolean; detail: string }): SystemNode => ({
    id, lane: 'outside', title, role, about,
    status: !i ? 'off' : i.configured ? 'ok' : 'off',
    reason: i && !i.configured ? i.detail : undefined,
    metric: i?.configured ? 'set up' : 'not set up',
    details: [['Settings', i?.detail ?? '—'], ['Checked', 'Whether it is set up; it is not called by this page']],
  });
  nodes.push(
    integration('claude', 'Claude', 'Anthropic API', 'The VLM check: an admin compares how a vision-language model reads a camera frame with YOLO’s verdict.', services?.integrations.claude),
    integration('firebase', 'Firebase', 'Push notifications', 'Sends notifications to members’ phones: a vital at 100%, the daily report ready.', services?.integrations.firebase),
    integration('brevo', 'Brevo', 'Email (SMTP)', 'Sends password resets, replies to members, and the watchdog’s alerts. Inbound replies come back to the Inbox through its webhook.', services?.integrations.email),
  );
  {
    const certs = host?.certificates ?? [];
    const failing = certs.filter((c) => !c.ok);
    const soonest = Math.min(...certs.filter((c) => c.daysLeft !== undefined).map((c) => c.daysLeft!));
    const lvl: Status = !certs.length ? 'off' : failing.length ? 'critical'
      : soonest <= LIMITS.certDays.critical ? 'critical' : soonest <= LIMITS.certDays.warning ? 'warning' : 'ok';
    nodes.push({
      id: 'letsencrypt', lane: 'outside', title: 'Let’s Encrypt', role: 'HTTPS certificates',
      status: lvl,
      reason: failing.length ? `${failing.length} certificate check(s) failing` : lvl !== 'ok' && certs.length ? `A certificate expires in ${Math.floor(soonest)} days` : undefined,
      metric: certs.length ? `${certs.length} certificates · soonest ${Math.floor(soonest)} d` : undefined,
      about: 'Issues the HTTPS certificates. The gateway renews each one by itself about 30 days before it expires.',
      details: certs.map((c) => [c.host, c.ok ? `${Math.floor(c.daysLeft ?? 0)} days left (${c.issuer ?? ''})` : (c.error ?? 'failed')]),
    });
  }

  // ── Server & upkeep ──
  if (host) {
    const root = host.filesystems.find((f) => f.mount === '/') ?? host.filesystems[0];
    // Averaged over 10 minutes, like Server health: a spike is not a problem.
    const since = Date.now() / 1000 - 600;
    const recent = host.history.filter((p) => p.t >= since);
    const cpu = recent.length ? recent.reduce((sum, p) => sum + p.cpu, 0) / recent.length : host.cpu.usedFraction;
    const cpuL = level(cpu, LIMITS.cpu);
    const memL = level(host.memory.usedFraction, LIMITS.memory);
    const diskL = root ? level(root.usedFraction, LIMITS.disk) : 'ok';
    const sys = host.system;
    const sysL: Status = sys?.failedUnits.length || sys?.securityUpdates || sys?.rebootRequired ? 'warning' : 'ok';
    const reasons = [
      cpuL !== 'ok' && `CPU ${pct(cpu)} over 10 min`,
      memL !== 'ok' && `memory ${pct(host.memory.usedFraction)}`,
      diskL !== 'ok' && root && `disk ${pct(root.usedFraction)}`,
      sys?.failedUnits.length && `failed services: ${sys.failedUnits.join(', ')}`,
      sys?.securityUpdates && `${sys.securityUpdates} security updates waiting`,
      sys?.rebootRequired && 'reboot needed',
    ].filter(Boolean);
    nodes.push({
      id: 'server', lane: 'host', title: 'Server', role: `${host.host.hostname} · ${host.host.cores} cores`,
      status: worst(cpuL, memL, diskL, sysL),
      reason: reasons.length ? reasons.join('; ') : undefined,
      metric: `CPU ${pct(cpu)} · RAM ${pct(host.memory.usedFraction)} · disk ${root ? pct(root.usedFraction) : '—'}`,
      about: 'The one cloud machine everything runs on. The Server health tab has its full vitals and history.',
      details: [
        ['System', `${host.host.os}, kernel ${host.host.kernel}`],
        ['CPU', `${host.host.cpuModel}, ${host.host.cores} cores`],
        ['Up', span(host.uptimeSeconds)],
        ['Load', host.cpu.load.map((l) => l.toFixed(2)).join(' / ')],
        ['Memory', `${bytes(host.memory.used)} of ${bytes(host.memory.total)}`],
        ['Disk /', root ? `${bytes(root.used)} of ${bytes(root.total)} (${bytes(root.free)} free)` : '—'],
        ['Updates', sys ? `${sys.pendingUpdates ?? '?'} pending, ${sys.securityUpdates ?? '?'} security` : '—'],
      ],
    });
  } else {
    nodes.push({
      id: 'server', lane: 'host', title: 'Server', role: 'The cloud machine', status: 'off',
      reason: (data.host as { reason: string }).reason, about: 'The one cloud machine everything runs on.', details: [],
    });
  }
  nodes.push({
    id: 'collector', lane: 'host', title: 'Health collector', role: 'systemd: hcs-health',
    status: !host ? 'critical' : host.stale ? 'critical' : 'ok',
    reason: !host ? (data.host as { reason: string }).reason : host.stale ? `Stopped: last sample ${span(host.ageSeconds)} ago` : undefined,
    metric: host ? `sampled ${span(host.ageSeconds)} ago` : 'no data',
    about: 'Runs on the host, outside Docker, so it sees the whole machine. Every 15 seconds it writes the vitals this tab and Server health show.',
    details: [['Script', 'infra/server-health/collect.py'], ['Writes', '~/ops/health/health.json']],
  });
  {
    const w = host?.ops?.watchdog;
    let status: Status = 'off';
    let reason: string | undefined = 'No data yet from the collector';
    if (w) {
      const minutes = w.lastCheckAt ? (Date.now() - Date.parse(w.lastCheckAt)) / 60_000 : Infinity;
      if (!w.scheduled) {
        status = 'warning';
        reason = 'Not scheduled: run  crontab ~/ops/crontab.txt  on the server';
      } else if (minutes > 15) {
        status = 'warning';
        reason = w.lastCheckAt ? `Last check ${ago(w.lastCheckAt)}` : 'Has never run';
      } else if (w.openProblems.length) {
        status = 'warning';
        reason = `${w.openProblems.length} open problem(s) emailed`;
      } else {
        status = 'ok';
        reason = undefined;
      }
    }
    nodes.push({
      id: 'watchdog', lane: 'host', title: 'Watchdog', role: 'cron · every 5 min',
      status, reason,
      metric: w ? (w.scheduled ? (w.lastCheckAt ? `checked ${ago(w.lastCheckAt)}` : 'never ran') : 'not scheduled') : undefined,
      about: 'Checks the stack, disk, backups, certificates and cameras every 5 minutes, and emails an alert when something breaks.',
      details: [
        ['Script', '~/ops/scripts/hcs-watchdog.py'],
        ['Scheduled', w ? (w.scheduled ? 'yes' : 'no') : '—'],
        ['Last check', w?.lastCheckAt ? ago(w.lastCheckAt) : 'never'],
      ],
      list: w?.openProblems.map((p) => ({ label: p, value: '', status: 'warning' as Status })),
    });
  }
  {
    const o = host?.ops?.offsite;
    let status: Status = 'off';
    let reason: string | undefined = 'No data yet from the collector';
    if (o) {
      const hours = o.lastOkAt ? (Date.now() - Date.parse(o.lastOkAt)) / 3.6e6 : Infinity;
      if (!o.configured) {
        status = 'warning';
        reason = 'Not set up: no ~/ops/offsite.env, so backups exist only on this server';
      } else if (!o.scheduled) {
        status = 'warning';
        reason = 'Not scheduled: run  crontab ~/ops/crontab.txt  on the server';
      } else if (hours > 26) {
        status = 'warning';
        reason = o.lastOkAt ? `Last copy ${ago(o.lastOkAt)}` : 'Has never succeeded';
      } else {
        status = 'ok';
        reason = undefined;
      }
    }
    nodes.push({
      id: 'offsite', lane: 'host', title: 'Off-site backup', role: 'cron · 01:30 UTC · rclone',
      status, reason,
      metric: o ? (o.lastOkAt ? `last copy ${ago(o.lastOkAt)}` : o.configured ? 'never ran' : 'not set up') : undefined,
      about: 'Copies the backups off this server every night, so a lost server does not lose the data.',
      details: [
        ['Script', '~/ops/scripts/hcs-offsite-backup.sh'],
        ['Set up', o ? (o.configured ? 'yes' : 'no') : '—'],
        ['Scheduled', o ? (o.scheduled ? 'yes' : 'no') : '—'],
        ['Last copy', o?.lastOkAt ? ago(o.lastOkAt) : 'never'],
      ],
    });
  }
  return nodes;
}
