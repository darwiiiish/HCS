'use client';

import { ReactNode, useEffect, useState } from 'react';
import { MetricChart, Sparkline } from '@/components/metric-chart';
import { Badge, Card, cx, ErrorText, Loading, PageHeader, Table } from '@/components/ui';
import {
  ago,
  alerts,
  bytes,
  type Alert,
  type HostHealth,
  type Level,
  level,
  LIMITS,
  pct,
  rate,
  type ServerHealth,
  span,
  useServerHealth,
} from '@/lib/server-health';

const RANGES = [
  { label: '1 h', hours: 1 },
  { label: '6 h', hours: 6 },
  { label: '24 h', hours: 24 },
];

const RANGE_KEY = 'hcs.admin.serverHealthRange';

/**
 * The server's vitals: what is wrong right now, the machine's CPU, memory,
 * disk and network over the last day, every container, the database, the
 * API, backups, certificates and the public addresses. Refreshes every 15 s.
 */
export default function ServerHealthPage() {
  const health = useServerHealth();
  const data = health.data;

  return (
    <>
      <PageHeader
        title="Server health"
        subtitle={
          data?.host.available
            ? `${data.host.host.hostname} · ${data.host.host.os} · up ${span(data.host.uptimeSeconds)} · sampled ${ago(data.host.collectedAt)}`
            : 'The server’s vitals, refreshed every 15 seconds.'
        }
        actions={
          health.isFetching ? <Badge>Refreshing</Badge> : data ? <Badge tone="ok">Live</Badge> : null
        }
      />
      {health.isLoading && <Loading />}
      <ErrorText error={health.error} />
      {data && <Report data={data} />}
    </>
  );
}

function Report({ data }: { data: ServerHealth }) {
  const list = alerts(data);
  const host = data.host;
  return (
    <div className="flex flex-col gap-6">
      <Alerts list={list} />
      {host.available ? <HostSections host={host} data={data} /> : null}
      <div className="grid gap-5 xl:grid-cols-2">
        <DatabaseCard data={data} />
        <ApiCard data={data} />
      </div>
    </div>
  );
}

// ── Alerts ─────────────────────────────────────────────────────────────────

function Alerts({ list }: { list: Alert[] }) {
  if (!list.length) {
    return (
      <Card className="flex items-center gap-3 border-ok/30">
        <StatusDot level="ok" />
        <div>
          <p className="font-semibold">All systems normal</p>
          <p className="text-sm text-muted">Nothing needs attention.</p>
        </div>
      </Card>
    );
  }
  const critical = list.filter((a) => a.level === 'critical').length;
  return (
    <Card className={critical ? 'border-danger/40' : 'border-gold/40'}>
      <p className="mb-3 font-semibold">
        {critical ? `${critical} critical` : ''}
        {critical && list.length > critical ? ', ' : ''}
        {list.length > critical ? `${list.length - critical} warning${list.length - critical > 1 ? 's' : ''}` : ''}
      </p>
      <ul className="flex flex-col gap-2">
        {list.map((a, i) => (
          <li key={i} className="flex items-start gap-3 text-sm">
            <StatusDot level={a.level} />
            <span>
              <span className="font-semibold">{a.title}</span>
              {a.detail && <span className="text-muted"> — {a.detail}</span>}
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** Status is never colour alone: a shape and a word go with it. */
function StatusDot({ level }: { level: Level }) {
  const icon = level === 'ok' ? '✓' : level === 'warning' ? '!' : '✕';
  return (
    <span
      aria-label={level}
      className={cx(
        'mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold',
        level === 'ok' && 'bg-ok/20 text-ok',
        level === 'warning' && 'bg-gold/20 text-gold',
        level === 'critical' && 'bg-danger/20 text-danger',
      )}
    >
      {icon}
    </span>
  );
}

function LevelBadge({ level }: { level: Level }) {
  return (
    <Badge tone={level === 'ok' ? 'ok' : level === 'warning' ? 'gold' : 'danger'}>
      {level === 'ok' ? 'OK' : level === 'warning' ? 'Warning' : 'Critical'}
    </Badge>
  );
}

// ── The machine ────────────────────────────────────────────────────────────

function HostSections({ host, data }: { host: HostHealth; data: ServerHealth }) {
  const [hours, setHours] = useState(6);
  useEffect(() => {
    try {
      const saved = Number(localStorage.getItem(RANGE_KEY));
      if (RANGES.some((r) => r.hours === saved)) setHours(saved);
    } catch {
      // No storage: the default range.
    }
  }, []);
  const pick = (h: number) => {
    setHours(h);
    try {
      localStorage.setItem(RANGE_KEY, String(h));
    } catch {
      // Not remembered.
    }
  };

  const since = Date.now() / 1000 - hours * 3600;
  const history = host.history.filter((p) => p.t >= since);
  const times = history.map((p) => p.t);
  const last60 = host.history.slice(-60);
  const root = host.filesystems.find((f) => f.mount === '/') ?? host.filesystems[0];
  const cores = host.host.cores;
  const perCore = host.cpu.load[0] / cores;

  return (
    <>
      {host.stale && (
        <ErrorText error={`These readings are ${span(host.ageSeconds)} old: the host collector has stopped. Check it with: systemctl status hcs-health`} />
      )}

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          label="CPU"
          value={pct(host.cpu.usedFraction)}
          detail={`${cores} cores · iowait ${pct(host.cpu.iowaitFraction)}`}
          status={level(host.cpu.usedFraction, LIMITS.cpu)}
          trend={last60.map((p) => p.cpu)}
          max={1}
        />
        <Stat
          label="Memory"
          value={pct(host.memory.usedFraction)}
          detail={`${bytes(host.memory.used)} of ${bytes(host.memory.total)}${host.memory.swapTotal ? ` · swap ${bytes(host.memory.swapUsed)}` : ' · no swap'}`}
          status={level(host.memory.usedFraction, LIMITS.memory)}
          trend={last60.map((p) => p.mem)}
          max={1}
        />
        <Stat
          label="Disk /"
          value={root ? pct(root.usedFraction) : '—'}
          detail={root ? `${bytes(root.free)} free of ${bytes(root.total)}` : ''}
          status={root ? level(root.usedFraction, LIMITS.disk) : 'ok'}
          trend={last60.map((p) => p.disk)}
          max={1}
        />
        <Stat
          label="Load (1 / 5 / 15 min)"
          value={host.cpu.load.map((l) => l.toFixed(2)).join(' / ')}
          detail={`${host.cpu.processes} processes · ${host.cpu.runnable} runnable`}
          status={level(perCore, LIMITS.loadPerCore)}
          trend={last60.map((p) => p.load)}
        />
        <Stat
          label="Network in / out"
          value={`${rate(host.io.netRx)} / ${rate(host.io.netTx)}`}
          trend={last60.map((p) => p.netRx + p.netTx)}
        />
        <Stat
          label="Disk read / write"
          value={`${rate(host.io.diskRead)} / ${rate(host.io.diskWrite)}`}
          trend={last60.map((p) => p.diskRead + p.diskWrite)}
        />
        <Stat
          label="Containers"
          value={`${host.containers.filter((c) => c.state === 'running').length} / ${host.containers.length} running`}
          detail={`${host.containers.filter((c) => c.health === 'healthy').length} healthy`}
          status={host.containers.some((c) => c.health === 'unhealthy' || ['restarting', 'dead'].includes(c.state)) ? 'critical' : 'ok'}
        />
        <Stat
          label="Uptime"
          value={span(host.uptimeSeconds)}
          detail={host.system?.rebootRequired ? 'Reboot needed for updates' : `kernel ${host.host.kernel}`}
          status={host.system?.rebootRequired ? 'warning' : 'ok'}
        />
      </section>

      <section>
        <CoreBars cores={host.cpu.cores} />
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="font-serif text-xl">History</h2>
          <div className="flex gap-1 rounded-xl border border-surface-high p-1" role="group" aria-label="Time range">
            {RANGES.map((r) => (
              <button
                key={r.hours}
                onClick={() => pick(r.hours)}
                aria-pressed={hours === r.hours}
                className={cx(
                  'rounded-lg px-3 py-1 text-xs font-semibold',
                  hours === r.hours ? 'bg-gold/15 text-gold' : 'text-muted hover:text-on-surface',
                )}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <MetricChart title="CPU used" times={times} series={[{ label: 'CPU', values: history.map((p) => p.cpu) }]}
            format={pct} max={1} limit={{ value: LIMITS.cpu.warning, label: 'warning' }} />
          <MetricChart title="Memory used" times={times} series={[{ label: 'Memory', values: history.map((p) => p.mem) }]}
            format={pct} max={1} limit={{ value: LIMITS.memory.warning, label: 'warning' }} />
          <MetricChart title={`Load average (${cores} cores)`} times={times}
            series={[{ label: 'Load', values: history.map((p) => p.load) }]}
            format={(v) => v.toFixed(1)} limit={{ value: cores, label: 'one per core' }} />
          <MetricChart title="Disk / used" times={times} series={[{ label: 'Disk', values: history.map((p) => p.disk) }]}
            format={pct} max={1} limit={{ value: LIMITS.disk.warning, label: 'warning' }} />
          <MetricChart title="Network" times={times} format={rate}
            series={[{ label: 'In', values: history.map((p) => p.netRx) }, { label: 'Out', values: history.map((p) => p.netTx) }]} />
          <MetricChart title="Disk I/O" times={times} format={rate}
            series={[{ label: 'Read', values: history.map((p) => p.diskRead) }, { label: 'Write', values: history.map((p) => p.diskWrite) }]} />
        </div>
      </section>

      <Containers host={host} />

      <div className="grid gap-5 xl:grid-cols-2">
        <PublicCard host={host} />
        <BackupsCard host={host} />
        <DisksCard host={host} />
        <SystemCard host={host} />
      </div>

      <Processes host={host} />
      {data.generatedAt && null}
    </>
  );
}

function Stat({
  label,
  value,
  detail,
  status,
  trend,
  max,
}: {
  label: string;
  value: string;
  detail?: string;
  status?: Level;
  trend?: number[];
  max?: number;
}) {
  return (
    <Card className="flex flex-col gap-2 p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-muted">{label}</span>
        {status && <LevelBadge level={status} />}
      </div>
      <span className="text-2xl font-semibold tabular-nums">{value}</span>
      {detail && <span className="text-xs text-outline">{detail}</span>}
      {trend && trend.length > 1 && (
        <div title="Last hour">
          <Sparkline values={trend} max={max} />
        </div>
      )}
    </Card>
  );
}

function CoreBars({ cores }: { cores: number[] }) {
  return (
    <Card className="p-4">
      <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted">Each core, now</p>
      <div className="flex flex-col gap-2">
        {cores.map((c, i) => (
          <Meter key={i} label={`Core ${i}`} fraction={c} text={pct(c)} status={level(c, LIMITS.cpu)} />
        ))}
      </div>
    </Card>
  );
}

function Meter({ label, fraction, text, status }: { label: string; fraction: number; text: string; status: Level }) {
  return (
    <div className="flex items-center gap-3 text-sm">
      <span className="w-20 shrink-0 truncate text-muted">{label}</span>
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-high" role="meter"
        aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(fraction * 100)} aria-label={label}>
        <div
          className={cx('h-full rounded-full', status === 'ok' ? 'bg-[#c08532]' : status === 'warning' ? 'bg-gold' : 'bg-danger')}
          style={{ width: `${Math.min(100, fraction * 100)}%` }}
        />
      </div>
      <span className="w-16 shrink-0 text-right tabular-nums">{text}</span>
    </div>
  );
}

// ── Containers and processes ──────────────────────────────────────────────

function Containers({ host }: { host: HostHealth }) {
  const totalMem = host.memory.total;
  return (
    <section>
      <h2 className="mb-3 font-serif text-xl">Containers</h2>
      <Table head={['Service', 'State', 'CPU', 'Memory', 'Network in / out', 'Disk read / write', 'Started', 'Restarts']}>
        {host.containers.map((c) => {
          const status: Level =
            c.health === 'unhealthy' || ['restarting', 'dead'].includes(c.state) || (c.state === 'exited' && c.exitCode !== 0)
              ? 'critical'
              : c.restartCount > 0 || c.health === 'starting'
                ? 'warning'
                : 'ok';
          return (
            <tr key={c.name}>
              <td className="px-4 py-3">
                <div className="font-semibold">{c.service}</div>
                <div className="text-xs text-outline">{c.image}</div>
              </td>
              <td className="px-4 py-3">
                <span className="flex items-center gap-2">
                  <StatusDot level={status} />
                  <span>
                    {c.state}
                    {c.health ? ` · ${c.health}` : ''}
                    {c.state === 'exited' ? ` (${c.exitCode})` : ''}
                  </span>
                </span>
              </td>
              <td className="px-4 py-3 tabular-nums">{c.cpu !== undefined ? `${c.cpu.toFixed(1)}%` : '—'}</td>
              <td className="px-4 py-3 tabular-nums">
                {c.memUsed !== undefined ? bytes(c.memUsed) : '—'}
                {c.memUsed !== undefined && c.memLimit && c.memLimit < totalMem * 0.98 && (
                  <span className="text-xs text-outline"> of {bytes(c.memLimit)}</span>
                )}
              </td>
              <td className="px-4 py-3 tabular-nums text-muted">
                {c.netIn !== undefined ? `${bytes(c.netIn)} / ${bytes(c.netOut)}` : '—'}
              </td>
              <td className="px-4 py-3 tabular-nums text-muted">
                {c.blockIn !== undefined ? `${bytes(c.blockIn)} / ${bytes(c.blockOut)}` : '—'}
              </td>
              <td className="px-4 py-3 text-muted">{c.state === 'running' ? ago(c.startedAt) : '—'}</td>
              <td className={cx('px-4 py-3 tabular-nums', c.restartCount ? 'text-gold' : 'text-muted')}>
                {c.restartCount}
                {c.oomKilled && <span className="ml-2 text-danger">OOM</span>}
              </td>
            </tr>
          );
        })}
      </Table>
    </section>
  );
}

function Processes({ host }: { host: HostHealth }) {
  return (
    <section>
      <h2 className="mb-3 font-serif text-xl">Busiest processes</h2>
      <Table head={['Command', 'PID', 'User', 'CPU', 'Memory', 'Running for']}>
        {host.topProcesses.map((p) => (
          <tr key={p.pid}>
            <td className="px-4 py-3 font-mono text-xs">{p.command}</td>
            <td className="px-4 py-3 tabular-nums text-muted">{p.pid}</td>
            <td className="px-4 py-3 text-muted">{p.user}</td>
            <td className="px-4 py-3 tabular-nums">{p.cpu.toFixed(1)}%</td>
            <td className="px-4 py-3 tabular-nums">{bytes(p.rss)} <span className="text-xs text-outline">({p.mem.toFixed(1)}%)</span></td>
            <td className="px-4 py-3 text-muted">{span(p.ageSeconds)}</td>
          </tr>
        ))}
      </Table>
      <p className="mt-2 text-xs text-outline">CPU above 100% means more than one core. Ranked by average CPU since each process started.</p>
    </section>
  );
}

// ── Cards ──────────────────────────────────────────────────────────────────

function Rows({ children }: { children: ReactNode }) {
  return <dl className="flex flex-col divide-y divide-surface-high text-sm">{children}</dl>;
}

function Row({ label, children, status }: { label: string; children: ReactNode; status?: Level }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2">
      <dt className="flex items-center gap-2 text-muted">
        {status && <StatusDot level={status} />}
        {label}
      </dt>
      <dd className="text-right tabular-nums">{children}</dd>
    </div>
  );
}

function CardTitle({ children }: { children: ReactNode }) {
  return <h2 className="mb-3 font-serif text-xl">{children}</h2>;
}

function PublicCard({ host }: { host: HostHealth }) {
  return (
    <Card>
      <CardTitle>Public addresses</CardTitle>
      <Rows>
        {(host.endpoints ?? []).map((e) => (
          <Row key={e.url} label={e.name} status={e.ok ? (e.ms && e.ms > 1500 ? 'warning' : 'ok') : 'critical'}>
            {e.ok ? `${e.ms} ms` : e.error ?? `HTTP ${e.status}`}
            <div className="text-xs text-outline">{e.url.replace('https://', '')}</div>
          </Row>
        ))}
        {host.certificates.map((c) => (
          <Row
            key={c.host}
            label={`Certificate · ${c.host.split('.')[0]}`}
            status={!c.ok ? 'critical' : (c.daysLeft ?? 0) <= LIMITS.certDays.critical ? 'critical' : (c.daysLeft ?? 0) <= LIMITS.certDays.warning ? 'warning' : 'ok'}
          >
            {c.ok ? `${Math.floor(c.daysLeft!)} days left` : 'check failed'}
            <div className="text-xs text-outline">{c.ok ? `${c.issuer} · renews automatically` : c.error}</div>
          </Row>
        ))}
      </Rows>
    </Card>
  );
}

function BackupsCard({ host }: { host: HostHealth }) {
  const b = host.backups;
  const hours = b?.latestAt ? (Date.now() - Date.parse(b.latestAt)) / 3.6e6 : null;
  return (
    <Card>
      <CardTitle>Database backups</CardTitle>
      {!b ? (
        <p className="text-sm text-muted">BACKUP_DIR is not set in the stack’s .env.</p>
      ) : b.error ? (
        <ErrorText error={b.error} />
      ) : (
        <Rows>
          <Row label="Latest" status={hours === null ? 'critical' : hours >= LIMITS.backupHours.critical ? 'critical' : hours >= LIMITS.backupHours.warning ? 'warning' : 'ok'}>
            {b.latestAt ? ago(b.latestAt) : 'none'}
            {b.latest && <div className="text-xs text-outline">{b.latest} · {bytes(b.latestSize)}</div>}
          </Row>
          <Row label="Kept">{b.count} dumps · {bytes(b.totalSize)}</Row>
          <Row label="Folder"><span className="font-mono text-xs">{b.folder}</span></Row>
          <Row label="Schedule">Nightly at 03:00 club time</Row>
        </Rows>
      )}
    </Card>
  );
}

function DisksCard({ host }: { host: HostHealth }) {
  return (
    <Card>
      <CardTitle>Storage</CardTitle>
      <div className="mb-4 flex flex-col gap-2">
        {host.filesystems.map((f) => (
          <Meter key={f.mount} label={f.mount} fraction={f.usedFraction}
            text={`${bytes(f.free)} free`} status={level(f.usedFraction, LIMITS.disk)} />
        ))}
      </div>
      {host.dockerDisk && (
        <Rows>
          {host.dockerDisk.map((d) => (
            <Row key={d.type} label={`Docker ${d.type.toLowerCase()}`}>
              {bytes(d.size)} <span className="text-xs text-outline">· {d.count}</span>
              {d.reclaimable > 0 && <div className="text-xs text-outline">{bytes(d.reclaimable)} reclaimable</div>}
            </Row>
          ))}
        </Rows>
      )}
    </Card>
  );
}

function SystemCard({ host }: { host: HostHealth }) {
  const sys = host.system;
  return (
    <Card>
      <CardTitle>System</CardTitle>
      <Rows>
        <Row label="Host">{host.host.hostname}</Row>
        <Row label="OS">{host.host.os}<div className="text-xs text-outline">kernel {host.host.kernel}</div></Row>
        <Row label="CPU">{host.host.cpuModel}<div className="text-xs text-outline">{host.host.cores} cores</div></Row>
        {sys && (
          <>
            <Row label="Reboot" status={sys.rebootRequired ? 'warning' : 'ok'}>
              {sys.rebootRequired ? 'Needed to finish updates' : 'Not needed'}
            </Row>
            <Row label="Updates" status={sys.securityUpdates ? 'warning' : 'ok'}>
              {sys.pendingUpdates ?? '—'} waiting
              {sys.securityUpdates ? <div className="text-xs text-outline">{sys.securityUpdates} security</div> : null}
            </Row>
            <Row label="Failed services" status={sys.failedUnits.length ? 'warning' : 'ok'}>
              {sys.failedUnits.length ? sys.failedUnits.join(', ') : 'None'}
            </Row>
          </>
        )}
        {host.temperatures.map((t) => (
          <Row key={t.name} label={`Temperature · ${t.name}`}>{t.celsius.toFixed(0)} °C</Row>
        ))}
      </Rows>
    </Card>
  );
}

function DatabaseCard({ data }: { data: ServerHealth }) {
  const db = data.database;
  return (
    <Card>
      <CardTitle>Database</CardTitle>
      {!db.ok ? (
        <ErrorText error={db.error} />
      ) : (
        <Rows>
          <Row label="Answers in" status={db.latencyMs! > 200 ? 'warning' : 'ok'}>{db.latencyMs!.toFixed(1)} ms</Row>
          <Row label="Size">{bytes(db.sizeBytes)}</Row>
          <Row label="Connections" status={level(db.connections!.total / db.connections!.max, { warning: 0.7, critical: 0.9 })}>
            {db.connections!.total} of {db.connections!.max}
            <div className="text-xs text-outline">
              {db.connections!.active} active{db.connections!.idleInTransaction ? ` · ${db.connections!.idleInTransaction} idle in transaction` : ''}
            </div>
          </Row>
          <Row label="Longest running query" status={(db.longestQuerySeconds ?? 0) > 60 ? 'warning' : 'ok'}>
            {db.longestQuerySeconds ? span(db.longestQuerySeconds) : 'none'}
          </Row>
          <Row label="Cache hit rate" status={db.cacheHitFraction != null && db.cacheHitFraction < 0.9 ? 'warning' : 'ok'}>
            {db.cacheHitFraction != null ? `${(db.cacheHitFraction * 100).toFixed(1)}%` : '—'}
          </Row>
          <Row label="Deadlocks">{db.deadlocks}</Row>
          <Row label="Running since">{db.startedAt ? ago(db.startedAt) : '—'}<div className="text-xs text-outline">{db.version}</div></Row>
          {db.largestTables?.length ? (
            <Row label="Largest tables">
              {db.largestTables.slice(0, 5).map((t) => (
                <div key={t.name} className="text-xs">
                  <span className="font-mono">{t.name}</span>{' '}
                  <span className="text-outline">{bytes(t.bytes)} · {t.rows.toLocaleString()} rows</span>
                </div>
              ))}
            </Row>
          ) : null}
        </Rows>
      )}
    </Card>
  );
}

function ApiCard({ data }: { data: ServerHealth }) {
  const a = data.api;
  return (
    <Card>
      <CardTitle>API</CardTitle>
      <Rows>
        <Row label="Running for">{span(a.uptimeSeconds)}</Row>
        <Row label="Memory">{bytes(a.rssBytes)}<div className="text-xs text-outline">heap {bytes(a.heapUsedBytes)} of {bytes(a.heapTotalBytes)}</div></Row>
        <Row label="Event loop delay" status={a.eventLoopDelayMs.p99 > 200 ? 'warning' : 'ok'}>
          {a.eventLoopDelayMs.mean.toFixed(1)} ms average
          <div className="text-xs text-outline">p99 {a.eventLoopDelayMs.p99.toFixed(1)} ms · max {a.eventLoopDelayMs.max.toFixed(1)} ms</div>
        </Row>
        <Row label="Node.js">{a.node}</Row>
      </Rows>
    </Card>
  );
}
