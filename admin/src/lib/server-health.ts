'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from './api';

// GET /admin/server-health: the host collector's file
// (infra/server-health/collect.py), plus the database and the API process.

export interface HistoryPoint {
  t: number; // epoch seconds
  cpu: number;
  mem: number;
  disk: number;
  load: number;
  netRx: number;
  netTx: number;
  diskRead: number;
  diskWrite: number;
}

export interface Container {
  name: string;
  service: string;
  project: string | null;
  image: string;
  state: string;
  health: string | null;
  exitCode: number;
  startedAt: string;
  restartCount: number;
  oomKilled: boolean;
  cpu?: number;
  memUsed?: number;
  memLimit?: number;
  netIn?: number;
  netOut?: number;
  blockIn?: number;
  blockOut?: number;
  pids?: number;
}

export interface Filesystem {
  mount: string;
  device: string;
  type: string;
  total: number;
  used: number;
  free: number;
  usedFraction: number;
  inodesFraction: number;
}

export interface HostHealth {
  available: true;
  ageSeconds: number;
  stale: boolean;
  collectedAt: string;
  intervalSeconds: number;
  host: { hostname: string; os: string; kernel: string; cpuModel: string; cores: number };
  uptimeSeconds: number;
  cpu: {
    usedFraction: number;
    iowaitFraction: number;
    cores: number[];
    load: [number, number, number];
    runnable: number;
    processes: number;
  };
  memory: {
    total: number;
    available: number;
    used: number;
    cached: number;
    usedFraction: number;
    swapTotal: number;
    swapUsed: number;
  };
  filesystems: Filesystem[];
  io: { netRx: number; netTx: number; diskRead: number; diskWrite: number };
  temperatures: { name: string; celsius: number }[];
  containers: Container[];
  topProcesses: {
    pid: number;
    user: string;
    cpu: number;
    mem: number;
    rss: number;
    ageSeconds: number;
    command: string;
  }[];
  backups: {
    folder: string;
    count?: number;
    totalSize?: number;
    latest?: string | null;
    latestSize?: number | null;
    latestAt?: string | null;
    error?: string;
  } | null;
  certificates: {
    host: string;
    ok: boolean;
    expiresAt?: string;
    daysLeft?: number;
    issuer?: string;
    error?: string;
  }[];
  endpoints?: { name: string; url: string; ok: boolean; status?: number; ms?: number; error?: string }[];
  dockerDisk?: { type: string; count: number; size: number; reclaimable: number }[];
  ops?: {
    watchdog: { scheduled: boolean; lastCheckAt: string | null; openProblems: string[] };
    offsite: { scheduled: boolean; configured: boolean; lastOkAt: string | null };
  };
  system?: {
    rebootRequired: boolean;
    failedUnits: string[];
    pendingUpdates: number | null;
    securityUpdates: number | null;
  };
  history: HistoryPoint[];
}

export interface DatabaseHealth {
  ok: boolean;
  error?: string;
  latencyMs?: number;
  sizeBytes?: number;
  connections?: { total: number; active: number; idleInTransaction: number; max: number };
  longestQuerySeconds?: number | null;
  cacheHitFraction?: number | null;
  deadlocks?: number;
  startedAt?: string;
  version?: string;
  largestTables?: { name: string; rows: number; bytes: number }[];
}

/** A check the API makes itself; `configured: false` when it is not set up. */
export type ServiceCheck =
  | { configured: false }
  | { configured: true; ok: boolean; latencyMs?: number; error?: string; paths?: number };

export interface CameraHealth {
  name: string;
  stall: string | null;
  source: string | null;
  simulated: boolean;
  hasStream: boolean;
  hasKey: boolean;
  lastSeenAt: string | null;
  watched: boolean;
}

export interface Integration {
  configured: boolean;
  detail: string;
}

export interface Services {
  redis: ServiceCheck;
  relay: ServiceCheck;
  cameras:
    | { ok: true; quietAfterSeconds: number; list: CameraHealth[] }
    | { ok: false; error: string };
  integrations: { claude: Integration; firebase: Integration; email: Integration };
}

export interface ServerHealth {
  generatedAt: string;
  reboot?: { available: false } | {
    available: true;
    required: boolean;
    pending: boolean;
    bootId: string;
  };
  /** Absent from an API older than the System tab. */
  services?: Services;
  host: HostHealth | { available: false; reason: string };
  database: DatabaseHealth;
  api: {
    uptimeSeconds: number;
    node: string;
    rssBytes: number;
    heapUsedBytes: number;
    heapTotalBytes: number;
    eventLoopDelayMs: { mean: number; p99: number; max: number };
  };
}

/** Refreshes as often as the collector samples. */
export const useServerHealth = () =>
  useQuery({
    queryKey: ['server-health'],
    queryFn: () => api<ServerHealth>('/admin/server-health'),
    refetchInterval: 15_000,
    refetchIntervalInBackground: false,
  });

// ── What is wrong, worst first ────────────────────────────────────────────

export type Level = 'ok' | 'warning' | 'critical';

export interface Alert {
  level: Exclude<Level, 'ok'>;
  title: string;
  detail?: string;
}

export const LIMITS = {
  cpu: { warning: 0.8, critical: 0.95 },
  memory: { warning: 0.85, critical: 0.95 },
  disk: { warning: 0.8, critical: 0.9 },
  loadPerCore: { warning: 1.5, critical: 3 },
  backupHours: { warning: 26, critical: 50 },
  certDays: { warning: 21, critical: 7 },
};

export function level(value: number, limit: { warning: number; critical: number }): Level {
  return value >= limit.critical ? 'critical' : value >= limit.warning ? 'warning' : 'ok';
}

/** The last [minutes] of history's average of [key]: a spike is not an alert. */
function recent(history: HistoryPoint[], key: keyof HistoryPoint, minutes: number): number | null {
  const since = Date.now() / 1000 - minutes * 60;
  const points = history.filter((p) => p.t >= since);
  return points.length ? points.reduce((sum, p) => sum + (p[key] as number), 0) / points.length : null;
}

export function alerts(health: ServerHealth): Alert[] {
  const list: Alert[] = [];
  const add = (lvl: Level, title: string, detail?: string) =>
    lvl !== 'ok' && list.push({ level: lvl, title, detail });

  const db = health.database;
  if (!db.ok) add('critical', 'Database is not answering', db.error);
  else if (db.connections) {
    add(level(db.connections.total / db.connections.max, { warning: 0.7, critical: 0.9 }),
      'Database connections nearly used up',
      `${db.connections.total} of ${db.connections.max}`);
    if ((db.longestQuerySeconds ?? 0) > 60)
      add('warning', 'A database query has run for over a minute', span(db.longestQuerySeconds!));
  }
  if (health.api.eventLoopDelayMs.p99 > 200)
    add('warning', 'API is slow to respond', `event loop p99 ${Math.round(health.api.eventLoopDelayMs.p99)} ms`);

  const host = health.host;
  if (!host.available) {
    add('warning', 'Host vitals unavailable', host.reason);
    return sortAlerts(list);
  }
  if (host.stale)
    add('critical', 'Host collector has stopped', `last sample ${span(host.ageSeconds)} ago`);

  const cpu10 = recent(host.history, 'cpu', 10) ?? host.cpu.usedFraction;
  add(level(cpu10, LIMITS.cpu), 'CPU is saturated', `${pct(cpu10)} average over the last 10 min`);
  const load10 = (recent(host.history, 'load', 10) ?? host.cpu.load[0]) / host.host.cores;
  add(level(load10, LIMITS.loadPerCore), 'Load is high',
    `${(load10 * host.host.cores).toFixed(1)} on ${host.host.cores} cores (10 min average)`);
  add(level(host.memory.usedFraction, LIMITS.memory), 'Memory is running out',
    `${bytes(host.memory.available)} available`);
  if (host.memory.swapTotal && host.memory.swapUsed / host.memory.swapTotal > 0.5)
    add('warning', 'Swap is heavily used', bytes(host.memory.swapUsed));
  for (const fs of host.filesystems) {
    add(level(fs.usedFraction, LIMITS.disk), `Disk ${fs.mount} is filling up`, `${bytes(fs.free)} free`);
    if (fs.inodesFraction > 0.85) add('warning', `Disk ${fs.mount} is running out of inodes`, pct(fs.inodesFraction));
  }

  for (const c of host.containers) {
    if (c.state !== 'running' && !(c.state === 'exited' && c.exitCode === 0))
      add('critical', `Container ${c.service} is ${c.state}`, c.exitCode ? `exit code ${c.exitCode}` : undefined);
    else if (c.health === 'unhealthy') add('critical', `Container ${c.service} is unhealthy`);
    if (c.oomKilled) add('critical', `Container ${c.service} ran out of memory`, 'killed by the kernel');
    if (c.restartCount > 0 && c.state === 'running')
      add('warning', `Container ${c.service} has restarted`, `${c.restartCount}×`);
  }

  for (const e of host.endpoints ?? [])
    if (!e.ok) add('critical', `${e.name} is unreachable`, e.error ?? `HTTP ${e.status}`);
  for (const cert of host.certificates) {
    if (!cert.ok) add('critical', `Certificate check failed for ${cert.host}`, cert.error);
    else if (cert.daysLeft !== undefined)
      add(cert.daysLeft <= LIMITS.certDays.critical ? 'critical' : cert.daysLeft <= LIMITS.certDays.warning ? 'warning' : 'ok',
        `Certificate for ${cert.host} expires soon`, `${Math.floor(cert.daysLeft)} days left`);
  }

  const b = host.backups;
  if (b?.error) add('critical', 'Backups cannot be read', b.error);
  else if (b && !b.latestAt) add('critical', 'No database backups found', b.folder);
  else if (b?.latestAt) {
    const hours = (Date.now() - Date.parse(b.latestAt)) / 3.6e6;
    add(hours >= LIMITS.backupHours.critical ? 'critical' : hours >= LIMITS.backupHours.warning ? 'warning' : 'ok',
      'The last database backup is old', `${Math.round(hours)} h ago`);
  }

  const sys = host.system;
  if (sys?.failedUnits.length) add('warning', 'System services have failed', sys.failedUnits.join(', '));
  if (sys?.securityUpdates) add('warning', 'Security updates are waiting', `${sys.securityUpdates} packages`);
  if (sys?.rebootRequired) add('warning', 'A reboot is needed', 'to finish installing updates');

  return sortAlerts(list);
}

const sortAlerts = (list: Alert[]) =>
  list.sort((a, b) => (a.level === b.level ? 0 : a.level === 'critical' ? -1 : 1));

// ── Formatting ────────────────────────────────────────────────────────────

export const pct = (fraction: number) => `${Math.round(fraction * 100)}%`;

export function bytes(n: number | null | undefined, digits = 1): string {
  if (n == null) return '—';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let i = 0;
  while (Math.abs(n) >= 1024 && i < units.length - 1) {
    n /= 1024;
    i++;
  }
  return `${i ? n.toFixed(digits) : Math.round(n)} ${units[i]}`;
}

export const rate = (n: number) => `${bytes(n)}/s`;

/** 42 → "42 s", 5400 → "1 h 30 min", 200000 → "2 d 7 h". */
export function span(seconds: number): string {
  if (seconds < 60) return `${Math.round(seconds)} s`;
  if (seconds < 3600) return `${Math.round(seconds / 60)} min`;
  if (seconds < 86400) {
    const h = Math.floor(seconds / 3600);
    const m = Math.round((seconds % 3600) / 60);
    return `${h} h${m ? ` ${m} min` : ''}`;
  }
  const d = Math.floor(seconds / 86400);
  const h = Math.round((seconds % 86400) / 3600);
  return `${d} d${h ? ` ${h} h` : ''}`;
}

export const ago = (iso: string) => `${span((Date.now() - Date.parse(iso)) / 1000)} ago`;
