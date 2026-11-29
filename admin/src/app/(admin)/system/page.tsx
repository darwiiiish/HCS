'use client';

import { useMemo, useState } from 'react';
import { Badge, Card, cx, ErrorText, Loading, PageHeader } from '@/components/ui';
import { ago, useServerHealth } from '@/lib/server-health';
import { buildSystem, type Status, type SystemNode } from '@/lib/system';

/**
 * The system architecture as one diagram: who connects, the club's cameras,
 * the cloud server with its containers grouped by network, and the outside
 * services, each box coloured by its health. Hover a box to light up its
 * connections. Refreshes every 15 s, from the same report as Server health.
 */
export default function SystemPage() {
  const health = useServerHealth();
  const data = health.data;
  const nodes = useMemo(() => (data ? buildSystem(data) : []), [data]);
  const [picked, setPicked] = useState<string | null>(null);

  const counts = useMemo(() => {
    const c = { ok: 0, warning: 0, critical: 0, off: 0 };
    for (const n of nodes) if (n.status !== 'none') c[n.status]++;
    return c;
  }, [nodes]);

  return (
    <>
      <PageHeader
        title="System"
        subtitle={
          data
            ? `The platform's architecture and how each part is doing · updated ${ago(data.generatedAt)}`
            : "The platform's architecture and how each part is doing."
        }
        actions={health.isFetching ? <Badge>Refreshing</Badge> : data ? <Badge tone="ok">Live</Badge> : null}
      />
      {health.isLoading && <Loading />}
      <ErrorText error={health.error} />
      {data && (
        <div className="flex flex-col gap-6">
          <Summary nodes={nodes} counts={counts} onPick={(id) => setPicked(picked === id ? null : id)} />
          <Architecture nodes={nodes} picked={picked} onPick={setPicked} />
          <Legend />
        </div>
      )}
    </>
  );
}

// ── Status look ────────────────────────────────────────────────────────────

const STATUS_WORD: Record<Status, string> = {
  ok: 'Healthy',
  warning: 'Needs attention',
  critical: 'Down',
  off: 'Not set up',
  none: 'Outside',
};

/** Status is never colour alone: a shape and a word go with it. */
function Dot({ status, className }: { status: Status; className?: string }) {
  const icon = { ok: '✓', warning: '!', critical: '✕', off: '–', none: '·' }[status];
  return (
    <span
      aria-label={STATUS_WORD[status]}
      className={cx(
        'inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold',
        status === 'ok' && 'bg-ok/20 text-ok',
        status === 'warning' && 'bg-gold/20 text-gold',
        status === 'critical' && 'bg-danger/25 text-danger',
        (status === 'off' || status === 'none') && 'bg-surface-high text-muted',
        className,
      )}
    >
      {icon}
    </span>
  );
}

const BORDER: Record<Status, string> = {
  ok: 'border-ok/35',
  warning: 'border-gold/60',
  critical: 'border-danger/70',
  off: 'border-surface-high border-dashed',
  none: 'border-surface-high',
};

const STROKE: Record<Status, string> = {
  ok: 'var(--color-ok)',
  warning: 'var(--color-gold)',
  critical: 'var(--color-danger)',
  off: 'var(--color-outline)',
  none: 'var(--color-outline)',
};

// ── Summary ────────────────────────────────────────────────────────────────

function Summary({
  nodes,
  counts,
  onPick,
}: {
  nodes: SystemNode[];
  counts: Record<'ok' | 'warning' | 'critical' | 'off', number>;
  onPick: (id: string) => void;
}) {
  const problems = nodes
    .filter((n) => n.status === 'critical' || n.status === 'warning')
    .sort((a, b) => (a.status === b.status ? 0 : a.status === 'critical' ? -1 : 1));
  const overall: Status = counts.critical ? 'critical' : counts.warning ? 'warning' : 'ok';
  return (
    <Card
      className={cx(
        overall === 'critical' && 'border-danger/40',
        overall === 'warning' && 'border-gold/40',
        overall === 'ok' && 'border-ok/30',
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Dot status={overall} className="h-8 w-8 text-sm" />
          <div>
            <p className="text-lg font-semibold">
              {overall === 'ok'
                ? 'Everything is running'
                : overall === 'critical'
                  ? 'Something is down'
                  : 'Running, with things to look at'}
            </p>
            <p className="text-sm text-muted">{nodes.filter((n) => n.status !== 'none').length} parts watched</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Count n={counts.ok} label="healthy" status="ok" />
          <Count n={counts.warning} label="need attention" status="warning" />
          <Count n={counts.critical} label="down" status="critical" />
          <Count n={counts.off} label="not set up" status="off" />
        </div>
      </div>
      {problems.length > 0 && (
        <ul className="mt-4 flex flex-col gap-1 border-t border-surface-high pt-4">
          {problems.map((n) => (
            <li key={n.id}>
              <button
                onClick={() => onPick(n.id)}
                className="flex w-full items-start gap-3 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-surface-high"
              >
                <Dot status={n.status} />
                <span>
                  <span className="font-semibold">{n.title}</span>
                  {n.reason && <span className="text-muted"> — {n.reason}</span>}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function Count({ n, label, status }: { n: number; label: string; status: Status }) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-2 rounded-full border px-3 py-1 text-sm',
        BORDER[status],
        n === 0 && 'opacity-50',
      )}
    >
      <Dot status={status} className="h-4 w-4 text-[9px]" />
      <span className="font-semibold tabular-nums">{n}</span>
      <span className="text-muted">{label}</span>
    </span>
  );
}

// ── The diagram ────────────────────────────────────────────────────────────

const W = 1460;
const H = 905;

/** Boundaries: where each part runs and which network it sits on. */
const ZONES: { x: number; y: number; w: number; h: number; title: string; hint: string; strong?: boolean; below?: boolean }[] = [
  { x: 10, y: 60, w: 230, h: 140, title: 'The club', hint: 'private network' },
  { x: 10, y: 220, w: 230, h: 380, title: 'Internet', hint: 'who connects' },
  { x: 10, y: 640, w: 230, h: 140, title: 'Third party', hint: 'certificates', strong: true },
  { x: 262, y: 10, w: 863, h: 885, title: 'Cloud server', hint: 'AWS eu-north-1 · Docker', strong: true },
  { x: 520, y: 70, w: 590, h: 135, title: 'Video & AI', hint: 'live video and the model' },
  { x: 520, y: 480, w: 400, h: 214, title: 'Data', hint: 'private network · no internet', below: true },
  { x: 520, y: 704, w: 400, h: 181, title: 'Websites', hint: 'served through the gateway' },
  { x: 920, y: 470, w: 190, h: 415, title: 'Upkeep', hint: 'on the host' },
  { x: 1145, y: 10, w: 305, h: 885, title: 'Third-party services', hint: 'outside', strong: true },
];

/** Where each box sits. Public addresses are drawn inside the gateway. */
const POS: Record<string, { x: number; y: number; w: number; h: number }> = {
  cameras: { x: 25, y: 98, w: 200, h: 64 },
  'members-app': { x: 25, y: 248, w: 200, h: 64 },
  'admin-browser': { x: 25, y: 368, w: 200, h: 64 },
  visitors: { x: 25, y: 488, w: 200, h: 64 },
  letsencrypt: { x: 25, y: 686, w: 200, h: 64 },
  gateway: { x: 300, y: 230, w: 180, h: 650 },
  media: { x: 540, y: 100, w: 150, h: 90 },
  vision: { x: 750, y: 108, w: 150, h: 64 },
  'test-lab': { x: 940, y: 108, w: 155, h: 64 },
  api: { x: 540, y: 240, w: 360, h: 210 },
  db: { x: 540, y: 510, w: 170, h: 64 },
  redis: { x: 730, y: 510, w: 170, h: 64 },
  backup: { x: 540, y: 606, w: 170, h: 64 },
  admin: { x: 540, y: 734, w: 220, h: 64 },
  landing: { x: 540, y: 808, w: 220, h: 64 },
  server: { x: 935, y: 500, w: 160, h: 64 },
  collector: { x: 935, y: 590, w: 160, h: 64 },
  watchdog: { x: 935, y: 686, w: 160, h: 64 },
  offsite: { x: 935, y: 776, w: 160, h: 64 },
  claude: { x: 1160, y: 238, w: 270, h: 64 },
  firebase: { x: 1160, y: 313, w: 270, h: 64 },
  brevo: { x: 1160, y: 388, w: 270, h: 64 },
  storage: { x: 1160, y: 776, w: 270, h: 64 },
};

/**
 * Connections, routed by hand: each starts and ends on a box edge, at most
 * one bend, no two share a segment and none crosses a box or another line.
 */
const WIRES: { from: string; to: string; label: string; path: [number, number][]; both?: boolean }[] = [
  { from: 'media', to: 'cameras', label: 'pulls RTSP over the tunnel', path: [[540, 130], [225, 130]] },
  { from: 'members-app', to: 'gateway', label: 'REST · video', path: [[225, 280], [300, 280]] },
  { from: 'admin-browser', to: 'gateway', label: 'pages · REST', path: [[225, 400], [300, 400]] },
  { from: 'visitors', to: 'gateway', label: 'website', path: [[225, 520], [300, 520]] },
  { from: 'gateway', to: 'letsencrypt', label: 'certificates', path: [[300, 718], [225, 718]] },
  { from: 'gateway', to: 'media', label: 'HLS video', path: [[440, 230], [440, 170], [540, 170]] },
  { from: 'gateway', to: 'api', label: 'API calls', path: [[480, 300], [540, 300]] },
  { from: 'gateway', to: 'admin', label: 'pages', path: [[480, 766], [540, 766]] },
  { from: 'gateway', to: 'landing', label: 'files', path: [[480, 840], [540, 840]] },
  { from: 'vision', to: 'media', label: 'frames', path: [[750, 140], [690, 140]] },
  { from: 'api', to: 'media', label: 'cameras · viewer check', path: [[615, 240], [615, 190]], both: true },
  { from: 'vision', to: 'api', label: 'detections & clips', path: [[825, 172], [825, 240]] },
  { from: 'api', to: 'claude', label: 'VLM check', path: [[900, 270], [1160, 270]] },
  { from: 'api', to: 'firebase', label: 'push notifications', path: [[900, 345], [1160, 345]] },
  { from: 'api', to: 'brevo', label: 'email', path: [[900, 420], [1160, 420]] },
  { from: 'api', to: 'db', label: 'reads & writes', path: [[625, 450], [625, 510]] },
  { from: 'api', to: 'redis', label: 'live events', path: [[815, 450], [815, 510]] },
  { from: 'backup', to: 'db', label: 'nightly dump', path: [[625, 606], [625, 574]] },
  { from: 'collector', to: 'server', label: 'samples', path: [[1015, 590], [1015, 564]] },
  { from: 'watchdog', to: 'brevo', label: 'alert emails', path: [[1095, 718], [1300, 718], [1300, 452]] },
  { from: 'offsite', to: 'storage', label: 'copies dumps', path: [[1095, 808], [1160, 808]] },
];

const STORAGE: SystemNode = {
  id: 'storage', lane: 'outside', title: 'Off-site storage', role: 'rclone remote', status: 'none',
  about: 'Where the off-site backup job copies the nightly dumps.', details: [],
};

function worstOf(a?: Status, b?: Status): Status {
  const s = [a, b];
  return s.includes('critical') ? 'critical' : s.includes('warning') ? 'warning' : 'ok';
}

/** The middle of the longest segment, where a wire's label goes. */
function labelAt(path: [number, number][]) {
  let best = { x: path[0][0], y: path[0][1], len: -1, vertical: false };
  for (let i = 1; i < path.length; i++) {
    const [x1, y1] = path[i - 1];
    const [x2, y2] = path[i];
    const len = Math.abs(x2 - x1) + Math.abs(y2 - y1);
    if (len > best.len) best = { x: (x1 + x2) / 2, y: (y1 + y2) / 2, len, vertical: x1 === x2 };
  }
  return best;
}

function Architecture({
  nodes,
  picked,
  onPick,
}: {
  nodes: SystemNode[];
  picked: string | null;
  onPick: (id: string | null) => void;
}) {
  const [hover, setHover] = useState<string | null>(null);
  const focus = hover ?? picked;
  const byId = useMemo(() => new Map([...nodes, STORAGE].map((n) => [n.id, n])), [nodes]);
  const sites = nodes.filter((n) => n.lane === 'public');

  const linked = useMemo(() => {
    if (!focus) return null;
    const set = new Set([focus]);
    for (const w of WIRES) {
      if (w.from === focus) set.add(w.to);
      if (w.to === focus) set.add(w.from);
    }
    return set;
  }, [focus]);

  return (
    <Card className="overflow-x-auto p-3 sm:p-4">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="block w-full min-w-[1100px]"
        role="img"
        aria-label="System architecture"
        onClick={(e) => e.target === e.currentTarget && onPick(null)}
      >
        <defs>
          {(['ok', 'warning', 'critical', 'off'] as Status[]).map((s) => (
            <marker key={s} id={`arch-${s}`} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="9" markerHeight="9" orient="auto-start-reverse">
              <path d="M0,0 L8,4 L0,8 z" fill={STROKE[s]} />
            </marker>
          ))}
        </defs>

        {ZONES.map((z) => (
          <g key={z.title}>
            <rect
              x={z.x}
              y={z.y}
              width={z.w}
              height={z.h}
              rx={14}
              fill={z.strong ? 'var(--color-surface)' : 'color-mix(in srgb, var(--color-surface-high) 35%, transparent)'}
              stroke="var(--color-outline)"
              strokeOpacity={z.strong ? 0.45 : 0.3}
              strokeDasharray={z.strong ? undefined : '6 5'}
            />
            <text x={z.x + 14} y={z.below ? z.y + z.h - 10 : z.y + 20} className="fill-gold text-[11px] font-bold uppercase tracking-wider">
              {z.title}
              <tspan className="fill-muted text-[11px] font-normal normal-case tracking-normal"> · {z.hint}</tspan>
            </text>
          </g>
        ))}

        {WIRES.map((w) => {
          const status = worstOf(byId.get(w.from)?.status, byId.get(w.to)?.status);
          const lit = !!linked && (w.from === focus || w.to === focus);
          const faded = !!linked && !lit;
          const color = lit || status !== 'ok' ? STROKE[status] : 'var(--color-outline)';
          return (
            <polyline
              key={`${w.from}>${w.to}`}
              points={w.path.map((p) => p.join(',')).join(' ')}
              fill="none"
              stroke={color}
              strokeWidth={lit ? 2.5 : 1.75}
              strokeOpacity={faded ? 0.1 : lit ? 1 : 0.8}
              strokeDasharray={status === 'ok' ? undefined : '5 4'}
              strokeLinejoin="round"
              markerEnd={`url(#arch-${lit || status !== 'ok' ? status : 'off'})`}
              markerStart={w.both ? `url(#arch-${lit || status !== 'ok' ? status : 'off'})` : undefined}
              className="transition-[stroke-opacity] duration-200"
            />
          );
        })}

        {[...byId.values()].map((n) => {
          const p = POS[n.id];
          if (!p) return null;
          const dim = !!linked && !linked.has(n.id);
          return (
            <foreignObject key={n.id} x={p.x} y={p.y} width={p.w} height={p.h} className="overflow-visible">
              <button
                onClick={() => onPick(picked === n.id ? null : n.id)}
                onMouseEnter={() => setHover(n.id)}
                onMouseLeave={() => setHover(null)}
                onFocus={() => setHover(n.id)}
                onBlur={() => setHover(null)}
                title={[n.reason, n.about].filter(Boolean).join('\n\n')}
                className={cx(
                  'flex h-full w-full flex-col overflow-hidden leading-snug rounded-xl border-2 bg-surface-low px-3 py-1.5 text-left transition',
                  BORDER[n.status],
                  n.status === 'none' && 'bg-surface',
                  picked === n.id && 'ring-2 ring-gold',
                  dim ? 'opacity-30' : 'hover:shadow-lg hover:shadow-black/30',
                  n.status === 'critical' && 'shadow-[0_0_0_4px] shadow-danger/10',
                )}
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="truncate text-[14px] font-semibold">{n.title}</span>
                  {n.status !== 'none' && <Dot status={n.status} className="h-4 w-4 text-[9px]" />}
                </span>
                <span className="truncate text-[11px] text-muted">{n.role}</span>
                {n.metric && <span className="truncate text-[11px] tabular-nums text-on-surface/80">{n.metric}</span>}
                {n.id === 'gateway' && (
                  <span className="mt-3 flex flex-col gap-2 border-t border-surface-high pt-3">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-muted">Public addresses</span>
                    {sites.map((s) => (
                      <span key={s.id} title={s.reason} className="flex flex-col rounded-lg bg-surface px-2 py-1.5">
                        <span className="flex items-center justify-between gap-2">
                          <span className="truncate text-[12px] font-semibold">{s.title}</span>
                          <Dot status={s.status} className="h-4 w-4 text-[9px]" />
                        </span>
                        <span className="truncate text-[10px] text-muted">{s.role}</span>
                        {s.metric && <span className="truncate text-[10px] tabular-nums text-on-surface/80">{s.metric}</span>}
                      </span>
                    ))}
                  </span>
                )}
              </button>
            </foreignObject>
          );
        })}

        {WIRES.map((w) => {
          const at = labelAt(w.path);
          const lit = !!linked && (w.from === focus || w.to === focus);
          const width = w.label.length * 6 + 14;
          // Short horizontal links: the label shows only while lit.
          if (!at.vertical && width > at.len - 8 && !lit) return null;
          const x = at.vertical ? at.x + 6 : at.x - width / 2;
          const y = at.vertical ? at.y - 10 : at.y - 22;
          return (
            <g key={`label-${w.from}>${w.to}`} className="pointer-events-none" opacity={linked && !lit ? 0.15 : 1}>
              <rect x={x} y={y} width={width} height={18} rx={9} fill={lit ? 'var(--color-surface-high)' : 'var(--color-surface-low)'} />
              <text x={x + width / 2} y={y + 13} textAnchor="middle" className={cx('text-[11px]', lit ? 'fill-on-surface' : 'fill-muted')}>
                {w.label}
              </text>
            </g>
          );
        })}
      </svg>
    </Card>
  );
}

function Legend() {
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-muted">
      {(['ok', 'warning', 'critical', 'off'] as Status[]).map((s) => (
        <span key={s} className="flex items-center gap-2">
          <Dot status={s} className="h-4 w-4 text-[9px]" /> {STATUS_WORD[s]}
        </span>
      ))}
      <span className="flex items-center gap-2">
        <svg width="28" height="6" aria-hidden>
          <line x1="0" y1="3" x2="28" y2="3" stroke="var(--color-outline)" strokeOpacity="0.6" />
        </svg>
        talks to
      </span>
      <span className="flex items-center gap-2">
        <svg width="28" height="6" aria-hidden>
          <line x1="0" y1="3" x2="28" y2="3" stroke="var(--color-gold)" strokeDasharray="5 4" />
        </svg>
        a connection with a problem at one end
      </span>
      <span>Hover a box to light up its connections and see what each one carries.</span>
    </div>
  );
}
