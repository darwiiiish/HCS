'use client';

import { useEffect, useState } from 'react';
import { Icon } from '@/components/icons';
import { MetricChart, Sparkline } from '@/components/metric-chart';
import { Badge, Card, cx, ErrorText, Loading, PageHeader } from '@/components/ui';
import {
  ago,
  alerts,
  bytes,
  type Alert,
  type Container,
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
 * disk and network over the last day, containers and storage. Refreshes every 15 s.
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
      {host.available ? <HostSections host={host} /> : null}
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

function HostSections({ host }: { host: HostHealth }) {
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
          status={host.containers.some((c) => containerLevel(c) === 'critical') ? 'critical' : host.containers.some((c) => containerLevel(c) === 'warning') ? 'warning' : 'ok'}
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

      <DisksCard host={host} />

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

// ── Containers ────────────────────────────────────────────────────────────

function containerLevel(c: Container): Level {
  if (c.oomKilled || c.health === 'unhealthy' ||
    (c.state !== 'running' && !(c.state === 'exited' && c.exitCode === 0))) return 'critical';
  return c.restartCount > 0 || c.health === 'starting' ? 'warning' : 'ok';
}

function Containers({ host }: { host: HostHealth }) {
  const rank = { critical: 0, warning: 1, ok: 2 };
  const containers = [...host.containers].sort((a, b) =>
    rank[containerLevel(a)] - rank[containerLevel(b)] || a.service.localeCompare(b.service));
  const attention = containers.filter((c) => containerLevel(c) !== 'ok').length;
  return (
    <section aria-labelledby="containers-title" className="overflow-hidden rounded-[14px] border border-surface-high bg-surface-low">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-surface-high px-5 py-4">
        <div>
          <h2 id="containers-title" className="font-serif text-xl">Containers</h2>
          <p className="mt-1 text-sm text-muted">Select a service for details. Scroll to see more.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge>{containers.filter((c) => c.state === 'running').length} / {containers.length} running</Badge>
          {attention > 0 && <Badge tone={containers.some((c) => containerLevel(c) === 'critical') ? 'danger' : 'gold'}>{attention} need attention</Badge>}
        </div>
      </header>
      {containers.length ? (
        <div role="region" aria-label="Container services" tabIndex={0} className="grid max-h-80 gap-2 overflow-y-auto overscroll-contain p-3 xl:grid-cols-2">
          {containers.map((c) => (
            <details key={c.name} className="group self-start rounded-lg border border-surface-high bg-surface-lowest open:border-outline-variant">
              <summary className="flex cursor-pointer list-none items-center gap-3 rounded-lg p-3 hover:bg-surface-mid [&::-webkit-details-marker]:hidden">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <StatusDot level={containerLevel(c)} />
                    <span className="truncate text-sm font-semibold" title={c.name}>{c.service}</span>
                  </div>
                  <p className="mt-1 truncate text-[13px] text-outline" title={c.name}>
                    {c.state}{c.health ? ` · ${c.health}` : ''}{c.oomKilled ? ' · out of memory' : ''}
                  </p>
                </div>
                <div className="w-14 shrink-0 text-right text-sm tabular-nums">
                  <span className="block text-xs text-outline">CPU</span>
                  {c.cpu !== undefined ? `${c.cpu.toFixed(1)}%` : '—'}
                </div>
                <div className="w-20 shrink-0 text-right text-sm tabular-nums">
                  <span className="block text-xs text-outline">Memory</span>
                  {bytes(c.memUsed)}
                </div>
                <Icon name="next" size={16} className="shrink-0 text-outline transition-transform group-open:rotate-90" />
              </summary>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-surface-high p-3 text-sm">
                <div className="col-span-2 min-w-0"><dt className="text-outline">Container</dt><dd className="break-all">{c.name}</dd></div>
                <div className="col-span-2 min-w-0"><dt className="text-outline">Image</dt><dd className="break-all">{c.image}</dd></div>
                <div><dt className="text-outline">Started</dt><dd>{c.state === 'running' ? ago(c.startedAt) : '—'}</dd></div>
                <div><dt className="text-outline">Restarts</dt><dd>{c.restartCount}{c.oomKilled && <span className="ml-2 text-danger">Out of memory</span>}</dd></div>
                <div><dt className="text-outline">Network in / out</dt><dd className="tabular-nums">{bytes(c.netIn)} / {bytes(c.netOut)}</dd></div>
                <div><dt className="text-outline">Disk read / write</dt><dd className="tabular-nums">{bytes(c.blockIn)} / {bytes(c.blockOut)}</dd></div>
                {c.memLimit !== undefined && <div><dt className="text-outline">Memory limit</dt><dd>{bytes(c.memLimit)}</dd></div>}
                {c.state === 'exited' && <div><dt className="text-outline">Exit code</dt><dd>{c.exitCode}</dd></div>}
              </dl>
            </details>
          ))}
        </div>
      ) : <p className="p-5 text-sm text-muted">No containers reported.</p>}
    </section>
  );
}

// ── Cards ──────────────────────────────────────────────────────────────────

function DisksCard({ host }: { host: HostHealth }) {
  const main = host.filesystems.find((f) => f.mount === '/') ?? host.filesystems[0];
  return (
    <Card>
      <h2 className="mb-3 font-serif text-xl">Storage</h2>
      {main ? (
        <Meter label={main.mount} fraction={main.usedFraction}
          text={`${bytes(main.free)} free`} status={level(main.usedFraction, LIMITS.disk)} />
      ) : <p className="text-sm text-muted">Storage readings unavailable.</p>}
    </Card>
  );
}
