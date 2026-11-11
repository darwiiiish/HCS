'use client';

import Link from 'next/link';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Badge, Card, cx, ErrorText, Loading, PageHeader } from '@/components/ui';
import { ago, useServerHealth } from '@/lib/server-health';
import { buildSystem, EDGES, LANES, type Status, type SystemNode } from '@/lib/system';

/**
 * The whole platform on one map: who connects, the public addresses, the
 * gateway, each container, the data, the outside services and the jobs on
 * the server, each coloured by its health. Click a box for its details.
 * Refreshes every 15 s, from the same report as Server health.
 */
export default function SystemPage() {
  const health = useServerHealth();
  const data = health.data;
  const nodes = useMemo(() => (data ? buildSystem(data) : []), [data]);
  const [selected, setSelected] = useState<string | null>(null);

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
            ? `Every part of the platform and how it is doing · updated ${ago(data.generatedAt)}`
            : 'Every part of the platform and how it is doing.'
        }
        actions={health.isFetching ? <Badge>Refreshing</Badge> : data ? <Badge tone="ok">Live</Badge> : null}
      />
      {health.isLoading && <Loading />}
      <ErrorText error={health.error} />
      {data && (
        <div className="flex flex-col gap-6">
          <Summary nodes={nodes} counts={counts} onPick={setSelected} />
          <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
            <SystemMap nodes={nodes} selected={selected} onSelect={setSelected} />
            <div className="xl:sticky xl:top-6">
              <Details node={nodes.find((n) => n.id === selected) ?? null} nodes={nodes} onSelect={setSelected} />
            </div>
          </div>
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

// ── The map ────────────────────────────────────────────────────────────────

interface Line {
  key: string;
  d: string;
  from: string;
  to: string;
  status: Status;
}

function SystemMap({
  nodes,
  selected,
  onSelect,
}: {
  nodes: SystemNode[];
  selected: string | null;
  onSelect: (id: string | null) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const refs = useRef(new Map<string, HTMLElement>());
  const [lines, setLines] = useState<Line[]>([]);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [hover, setHover] = useState<string | null>(null);
  const focus = hover ?? selected;

  const byId = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);

  const measure = useCallback(() => {
    const root = box.current;
    if (!root) return;
    const base = root.getBoundingClientRect();
    const rect = (id: string) => {
      const el = refs.current.get(id);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: r.left - base.left, y: r.top - base.top, w: r.width, h: r.height };
    };
    const next: Line[] = [];
    for (const e of EDGES) {
      const a = rect(e.from);
      const b = rect(e.to);
      if (!a || !b) continue;
      let d: string;
      const sameRow = Math.abs(a.y - b.y) < 8;
      if (sameRow) {
        // Side to side, bowing below the row.
        const leftToRight = a.x < b.x;
        const x1 = leftToRight ? a.x + a.w : a.x;
        const x2 = leftToRight ? b.x : b.x + b.w;
        const y = a.y + a.h * 0.7;
        d = `M${x1},${y} C${x1 + (leftToRight ? 24 : -24)},${y + 26} ${x2 + (leftToRight ? -24 : 24)},${y + 26} ${x2},${y}`;
      } else {
        const down = b.y > a.y;
        // Spread several lines leaving one box across its edge.
        const x1 = a.x + a.w / 2 + Math.max(-a.w / 3, Math.min(a.w / 3, (b.x + b.w / 2 - (a.x + a.w / 2)) / 6));
        const x2 = b.x + b.w / 2 + Math.max(-b.w / 3, Math.min(b.w / 3, (a.x + a.w / 2 - (b.x + b.w / 2)) / 6));
        const y1 = down ? a.y + a.h : a.y;
        const y2 = down ? b.y : b.y + b.h;
        const bend = Math.max(30, Math.abs(y2 - y1) / 2);
        d = `M${x1},${y1} C${x1},${y1 + (down ? bend : -bend)} ${x2},${y2 + (down ? -bend : bend)} ${x2},${y2}`;
      }
      const s = [byId.get(e.from)?.status, byId.get(e.to)?.status];
      const status: Status = s.includes('critical') ? 'critical' : s.includes('warning') ? 'warning' : 'ok';
      next.push({ key: `${e.from}>${e.to}`, d, from: e.from, to: e.to, status });
    }
    setLines(next);
    setSize({ w: root.scrollWidth, h: root.scrollHeight });
  }, [byId]);

  useLayoutEffect(measure, [measure, nodes]);
  useEffect(() => {
    const root = box.current;
    if (!root) return;
    const observer = new ResizeObserver(() => measure());
    observer.observe(root);
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [measure]);

  const linked = useMemo(() => {
    if (!focus) return null;
    const set = new Set([focus]);
    for (const e of EDGES) {
      if (e.from === focus) set.add(e.to);
      if (e.to === focus) set.add(e.from);
    }
    return set;
  }, [focus]);

  return (
    <Card className="overflow-hidden p-0">
      <div ref={box} className="relative px-4 py-5 sm:px-6" onClick={(e) => e.target === e.currentTarget && onSelect(null)}>
        <svg
          className="pointer-events-none absolute inset-0 hidden sm:block"
          width={size.w}
          height={size.h}
          aria-hidden
        >
          <defs>
            {(['ok', 'warning', 'critical'] as Status[]).map((s) => (
              <marker key={s} id={`arrow-${s}`} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M0,0 L8,4 L0,8 z" fill={STROKE[s]} />
              </marker>
            ))}
          </defs>
          {lines.map((l) => {
            const on = !linked || (linked.has(l.from) && linked.has(l.to) && (l.from === focus || l.to === focus));
            const lit = !!linked && on;
            const color = lit ? STROKE[l.status === 'ok' ? 'ok' : l.status] : l.status === 'ok' ? 'var(--color-outline)' : STROKE[l.status];
            return (
              <path
                key={l.key}
                d={l.d}
                fill="none"
                stroke={color}
                strokeWidth={lit ? 2 : 1.25}
                strokeOpacity={linked ? (on ? 0.95 : 0.06) : l.status === 'ok' ? 0.28 : 0.6}
                strokeDasharray={l.status === 'ok' ? undefined : '5 4'}
                markerEnd={lit ? `url(#arrow-${l.status})` : undefined}
                className="transition-[stroke-opacity] duration-200"
              />
            );
          })}
        </svg>

        <div className="relative flex flex-col gap-9">
          {LANES.map((lane) => {
            const inLane = nodes.filter((n) => n.lane === lane.id);
            if (!inLane.length) return null;
            return (
              <section key={lane.id} className="flex flex-col gap-3 lg:flex-row lg:items-center lg:gap-6">
                <div className="lg:w-36 lg:shrink-0">
                  <h2 className="text-[11px] font-bold uppercase tracking-wider text-gold">{lane.title}</h2>
                  <p className="text-xs text-muted">{lane.hint}</p>
                </div>
                <div
                  className={cx(
                    'grid flex-1 gap-3 sm:flex sm:flex-wrap sm:justify-center',
                    lane.id === 'data' && 'rounded-2xl border border-dashed border-surface-high p-3',
                  )}
                >
                  {inLane.map((n) => (
                    <NodeBox
                      key={n.id}
                      node={n}
                      selected={selected === n.id}
                      dim={!!linked && !linked.has(n.id)}
                      onSelect={() => onSelect(selected === n.id ? null : n.id)}
                      onHover={setHover}
                      register={(el) => {
                        if (el) refs.current.set(n.id, el);
                        else refs.current.delete(n.id);
                      }}
                    />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </Card>
  );
}

function NodeBox({
  node,
  selected,
  dim,
  onSelect,
  onHover,
  register,
}: {
  node: SystemNode;
  selected: boolean;
  dim: boolean;
  onSelect: () => void;
  onHover: (id: string | null) => void;
  register: (el: HTMLElement | null) => void;
}) {
  const outside = node.status === 'none';
  return (
    <button
      ref={register}
      onClick={onSelect}
      onMouseEnter={() => onHover(node.id)}
      onMouseLeave={() => onHover(null)}
      onFocus={() => onHover(node.id)}
      onBlur={() => onHover(null)}
      title={node.reason}
      className={cx(
        'group relative flex w-full flex-col gap-1 rounded-xl border-2 bg-surface-low px-3.5 py-3 text-left transition sm:w-52',
        BORDER[node.status],
        outside && 'bg-surface',
        selected && 'ring-2 ring-gold ring-offset-2 ring-offset-surface-low',
        dim ? 'opacity-35' : 'hover:-translate-y-0.5 hover:shadow-lg hover:shadow-black/30',
        node.status === 'critical' && 'shadow-[0_0_0_4px] shadow-danger/10',
      )}
    >
      <span className="flex items-center justify-between gap-2">
        <span className="truncate font-semibold">{node.title}</span>
        {!outside && <Dot status={node.status} />}
      </span>
      <span className="truncate text-xs text-muted">{node.role}</span>
      {node.metric && <span className="truncate text-xs tabular-nums text-on-surface/80">{node.metric}</span>}
      {node.status === 'critical' && (
        <span className="absolute -right-1 -top-1 flex h-3 w-3">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-danger opacity-60" />
          <span className="relative inline-flex h-3 w-3 rounded-full bg-danger" />
        </span>
      )}
    </button>
  );
}

// ── Details ────────────────────────────────────────────────────────────────

function Details({
  node,
  nodes,
  onSelect,
}: {
  node: SystemNode | null;
  nodes: SystemNode[];
  onSelect: (id: string) => void;
}) {
  if (!node) {
    return (
      <Card>
        <p className="font-semibold">Pick a part</p>
        <p className="mt-1 text-sm text-muted">
          Click any box on the map to see what it does, its numbers, and what it talks to. Hover a box to light up
          its connections.
        </p>
      </Card>
    );
  }
  const title = (id: string) => nodes.find((n) => n.id === id)?.title ?? id;
  const out = EDGES.filter((e) => e.from === node.id);
  const into = EDGES.filter((e) => e.to === node.id);
  return (
    <Card className={cx('flex flex-col gap-4', BORDER[node.status])}>
      <div>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-serif text-2xl">{node.title}</h2>
            <p className="text-sm text-muted">{node.role}</p>
          </div>
          {node.status !== 'none' && (
            <Badge
              tone={node.status === 'ok' ? 'ok' : node.status === 'warning' ? 'gold' : node.status === 'critical' ? 'danger' : 'neutral'}
            >
              {STATUS_WORD[node.status]}
            </Badge>
          )}
        </div>
        {node.reason && (
          <p
            className={cx(
              'mt-3 rounded-lg px-3 py-2 text-sm',
              node.status === 'critical' ? 'bg-danger/10 text-danger' : node.status === 'warning' ? 'bg-gold/10 text-gold' : 'bg-surface-high text-muted',
            )}
          >
            {node.reason}
          </p>
        )}
        <p className="mt-3 text-sm leading-relaxed">{node.about}</p>
      </div>

      {node.details.length > 0 && (
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 border-t border-surface-high pt-4 text-sm">
          {node.details.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-muted">{k}</dt>
              <dd className="break-words tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>
      )}

      {node.list && node.list.length > 0 && (
        <ul className="flex max-h-64 flex-col gap-1.5 overflow-y-auto border-t border-surface-high pt-4 text-sm">
          {node.list.map((row, i) => (
            <li key={i} className="flex items-center gap-2">
              <Dot status={row.status} className="h-4 w-4 text-[9px]" />
              <span className="flex-1 truncate">{row.label}</span>
              {row.value && <span className="truncate text-xs text-muted">{row.value}</span>}
            </li>
          ))}
        </ul>
      )}

      {(out.length > 0 || into.length > 0) && (
        <div className="flex flex-col gap-2 border-t border-surface-high pt-4 text-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Connections</p>
          {out.map((e) => (
            <button key={`o${e.to}`} onClick={() => onSelect(e.to)} className="flex items-baseline gap-2 text-left hover:text-gold">
              <span className="text-gold">→</span>
              <span className="font-semibold">{title(e.to)}</span>
              <span className="text-muted">{e.label}</span>
            </button>
          ))}
          {into.map((e) => (
            <button key={`i${e.from}`} onClick={() => onSelect(e.from)} className="flex items-baseline gap-2 text-left hover:text-gold">
              <span className="text-muted">←</span>
              <span className="font-semibold">{title(e.from)}</span>
              <span className="text-muted">{e.label}</span>
            </button>
          ))}
        </div>
      )}

      {node.lane !== 'clients' && (
        <Link href="/server-health" className="text-sm text-gold hover:underline">
          Full vitals and history in Server health →
        </Link>
      )}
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
      <span>Outside services show whether they are set up; this page does not call them.</span>
    </div>
  );
}
