'use client';

// Small line charts for the Server health tab: one y-axis each, a hover
// crosshair with the values, and an optional dashed limit line.

import { PointerEvent, useMemo, useRef, useState } from 'react';

/** Validated against the card surface (dataviz validator, dark mode). */
export const SERIES_COLORS = ['#c08532', '#3d8be0'];

export interface Series {
  label: string;
  values: number[];
}

export function MetricChart({
  title,
  times,
  series,
  format,
  max,
  limit,
  height = 140,
}: {
  title: string;
  times: number[]; // epoch seconds, one per value
  series: Series[];
  format: (value: number) => string;
  /** Fixed top of the y-axis (e.g. 1 for fractions); otherwise from the data. */
  max?: number;
  limit?: { value: number; label: string };
  height?: number;
}) {
  const width = 600;
  const pad = { top: 8, right: 8, bottom: 20, left: 56 };
  const box = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<number | null>(null);

  const { top, x, y, ticks } = useMemo(() => {
    const dataMax = Math.max(0, ...series.flatMap((s) => s.values), limit?.value ?? 0);
    const top = max ?? niceCeil(dataMax || 1);
    const t0 = times[0] ?? 0;
    const t1 = times[times.length - 1] ?? 1;
    const x = (t: number) =>
      pad.left + ((t - t0) / Math.max(1, t1 - t0)) * (width - pad.left - pad.right);
    const y = (v: number) =>
      pad.top + (1 - Math.min(v, top) / top) * (height - pad.top - pad.bottom);
    return { top, x, y, ticks: [0, top / 2, top] };
  }, [series, times, max, limit, height, pad.left, pad.right, pad.top, pad.bottom]);

  if (times.length < 2) {
    return (
      <figure className="rounded-2xl border border-surface-high bg-surface-low p-4">
        <figcaption className="text-xs font-semibold uppercase tracking-wider text-muted">{title}</figcaption>
        <p className="py-8 text-center text-sm text-outline">Collecting history…</p>
      </figure>
    );
  }

  const onMove = (event: PointerEvent<SVGSVGElement>) => {
    const rect = box.current!.getBoundingClientRect();
    const px = ((event.clientX - rect.left) / rect.width) * width;
    let best = 0;
    for (let i = 1; i < times.length; i++)
      if (Math.abs(x(times[i]) - px) < Math.abs(x(times[best]) - px)) best = i;
    setHover(best);
  };

  const path = (values: number[]) =>
    values.map((v, i) => `${i ? 'L' : 'M'}${x(times[i]).toFixed(1)},${y(v).toFixed(1)}`).join('');
  const span = times[times.length - 1] - times[0];
  const timeTicks = [0, 0.5, 1].map((f) => times[0] + f * span);
  const latest = series.map((s) => s.values[s.values.length - 1]);

  return (
    <figure className="rounded-2xl border border-surface-high bg-surface-low p-4">
      <figcaption className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-muted">{title}</span>
        {series.length > 1 ? (
          <span className="flex gap-3 text-xs text-muted">
            {series.map((s, i) => (
              <span key={s.label} className="flex items-center gap-1.5">
                <span className="inline-block h-0.5 w-3 rounded" style={{ background: SERIES_COLORS[i] }} />
                {s.label} <span className="text-on-surface">{format(latest[i])}</span>
              </span>
            ))}
          </span>
        ) : (
          <span className="text-sm font-semibold text-on-surface">{format(latest[0])}</span>
        )}
      </figcaption>
      <div className="relative">
        <svg
          ref={box}
          viewBox={`0 0 ${width} ${height}`}
          className="block h-auto w-full touch-none"
          role="img"
          aria-label={`${title}, last ${Math.round(span / 3600)} hours`}
          onPointerMove={onMove}
          onPointerLeave={() => setHover(null)}
        >
          {ticks.map((t) => (
            <g key={t}>
              <line x1={pad.left} x2={width - pad.right} y1={y(t)} y2={y(t)} stroke="var(--color-surface-high)" strokeWidth={1} />
              <text x={pad.left - 6} y={y(t) + 4} textAnchor="end" fontSize={11} fill="var(--color-outline)">
                {format(t)}
              </text>
            </g>
          ))}
          {timeTicks.map((t, i) => (
            <text
              key={i}
              x={x(t)}
              y={height - 4}
              textAnchor={i === 0 ? 'start' : i === 2 ? 'end' : 'middle'}
              fontSize={11}
              fill="var(--color-outline)"
            >
              {clock(t)}
            </text>
          ))}
          {limit && limit.value <= top && (
            <g>
              <line x1={pad.left} x2={width - pad.right} y1={y(limit.value)} y2={y(limit.value)}
                stroke="var(--color-danger)" strokeOpacity={0.6} strokeDasharray="4 4" strokeWidth={1} />
              <text x={width - pad.right} y={y(limit.value) - 4} textAnchor="end" fontSize={10} fill="var(--color-outline)">
                {limit.label}
              </text>
            </g>
          )}
          {series.map((s, i) => (
            <path key={s.label} d={path(s.values)} fill="none" stroke={SERIES_COLORS[i]} strokeWidth={2}
              strokeLinejoin="round" strokeLinecap="round" />
          ))}
          {hover !== null && (
            <g>
              <line x1={x(times[hover])} x2={x(times[hover])} y1={pad.top} y2={height - pad.bottom}
                stroke="var(--color-outline)" strokeWidth={1} />
              {series.map((s, i) => (
                <circle key={s.label} cx={x(times[hover])} cy={y(s.values[hover])} r={4}
                  fill={SERIES_COLORS[i]} stroke="var(--color-surface-low)" strokeWidth={2} />
              ))}
            </g>
          )}
        </svg>
        {hover !== null && (
          <div
            className="pointer-events-none absolute top-0 z-10 rounded-lg border border-surface-high bg-surface px-2.5 py-1.5 text-xs shadow-lg"
            style={{
              left: `${(x(times[hover]) / width) * 100}%`,
              transform: x(times[hover]) > width / 2 ? 'translateX(calc(-100% - 8px))' : 'translateX(8px)',
            }}
          >
            <div className="text-outline">{clock(times[hover], true)}</div>
            {series.map((s, i) => (
              <div key={s.label} className="flex items-center gap-1.5 whitespace-nowrap">
                <span className="inline-block h-2 w-2 rounded-full" style={{ background: SERIES_COLORS[i] }} />
                <span className="text-muted">{s.label}</span>
                <span className="font-semibold text-on-surface">{format(s.values[hover])}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </figure>
  );
}

/** A tiny trend line for a stat tile; no axes, no hover. */
export function Sparkline({ values, max }: { values: number[]; max?: number }) {
  if (values.length < 2) return null;
  const top = max ?? Math.max(...values, 1e-9);
  const w = 120;
  const h = 28;
  const d = values
    .map((v, i) => `${i ? 'L' : 'M'}${((i / (values.length - 1)) * w).toFixed(1)},${(h - 2 - (Math.min(v, top) / top) * (h - 4)).toFixed(1)}`)
    .join('');
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-7 w-full" aria-hidden preserveAspectRatio="none">
      <path d={d} fill="none" stroke={SERIES_COLORS[0]} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function clock(epoch: number, withDay = false): string {
  return new Date(epoch * 1000).toLocaleString([], {
    ...(withDay ? { weekday: 'short' } : {}),
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** 0.83 → 1, 7.2 → 10, 1.4e6 → 2e6: a round top for the y-axis. */
function niceCeil(value: number): number {
  const exp = Math.pow(10, Math.floor(Math.log10(value)));
  const f = value / exp;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * exp;
}
