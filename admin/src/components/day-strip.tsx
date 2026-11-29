'use client';

// A horse's day on one 24-hour strip, at the same scale on every page:
// posture on the top lane (standing, lying down, out of the stall), and
// drinking, eating, care and movement on the lane under it.

import { useEffect, useState } from 'react';
import type { HorseEvent } from '@/lib/types';
import { describeEvent } from './horse-rows';
import { cx, time } from './ui';

/** The yard's daylight, as the app draws it (lib/theme/stable_look.dart). */
const DAY_FROM = 6;
const NIGHT_FROM = 19;

/** The shortest mark drawn, in minutes, so a 20-second drink still shows. */
const MIN_MARK = 5;

const INK = {
  standing: 'var(--color-ink-stand)',
  lying: 'var(--color-ink-lie)',
  away: 'var(--color-ink-away)',
  drink: 'var(--color-ink-water)',
  feed: 'var(--color-ink-feed)',
  care: 'var(--color-ink-care)',
  activity: 'var(--color-ink-move)',
};

export const STRIP_LEGEND: { label: string; ink: string }[] = [
  { label: 'Standing', ink: INK.standing },
  { label: 'Lying down', ink: INK.lying },
  { label: 'Out of stall', ink: INK.away },
  { label: 'Drinking', ink: INK.drink },
  { label: 'Eating', ink: INK.feed },
  { label: 'Care visit', ink: INK.care },
  { label: 'Moving', ink: INK.activity },
];

function minuteOfDay(iso: string, midnight: number): number {
  return (Date.parse(iso) - midnight) / 60_000;
}

/** The minute of the day it is now, ticking once a minute. */
function useNowMinute(midnight: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);
  return Math.min(1440, (now - midnight) / 60_000);
}

function startOfToday(): number {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export function DayStrip({
  events,
  className,
  tall,
}: {
  events: HorseEvent[];
  className?: string;
  /** Taller lanes, for a horse's own page. */
  tall?: boolean;
}) {
  const midnight = startOfToday();
  const now = useNowMinute(midnight);
  const h = tall ? 44 : 30;
  const top = tall ? 22 : 15;

  const marks = events.map((e) => {
    const from = Math.max(0, minuteOfDay(e.startedAt, midnight));
    const to = Math.min(now, e.endedAt ? minuteOfDay(e.endedAt, midnight) : now);
    const width = Math.max(MIN_MARK, to - from);
    const label = `${time(e.startedAt)}${e.endedAt ? `–${time(e.endedAt)}` : ' – now'} · ${describeEvent(e)}`;
    return { e, from, width, label };
  });

  const lane1 = marks.filter((m) => m.e.kind === 'posture' || m.e.kind === 'away');
  const lane2 = marks.filter((m) => m.e.kind !== 'posture' && m.e.kind !== 'away');
  // Movement first, so a drink or a care visit inside it is drawn on top.
  lane2.sort((a, b) => (a.e.kind === 'activity' ? -1 : 0) - (b.e.kind === 'activity' ? -1 : 0));

  return (
    <svg
      viewBox={`0 0 1440 ${h}`}
      preserveAspectRatio="none"
      role="img"
      aria-label={`Today: ${events.length} detections`}
      className={cx('block w-full overflow-visible', tall ? 'h-11' : 'h-[30px]', className)}
    >
      {/* Night and day under the lanes. */}
      <rect x={0} y={0} width={DAY_FROM * 60} height={h} fill="var(--color-surface-lowest)" />
      <rect x={DAY_FROM * 60} y={0} width={(NIGHT_FROM - DAY_FROM) * 60} height={h} fill="var(--color-surface-mid)" />
      <rect x={NIGHT_FROM * 60} y={0} width={(24 - NIGHT_FROM) * 60} height={h} fill="var(--color-surface-lowest)" />

      {Array.from({ length: 7 }, (_, i) => (i + 1) * 180).map((m) => (
        <line
          key={m}
          x1={m}
          x2={m}
          y1={0}
          y2={h}
          stroke="var(--color-outline-variant)"
          strokeOpacity={m % 360 === 0 ? 0.7 : 0.35}
          vectorEffect="non-scaling-stroke"
        />
      ))}

      {lane1.map(({ e, from, width, label }) => {
        const lying = e.kind === 'posture' && String(e.data.posture) === 'lying_down';
        const fill = e.kind === 'away' ? INK.away : lying ? INK.lying : INK.standing;
        return (
          <rect key={e.id} x={from} y={2} width={width} height={top - 4} fill={fill} rx={0}>
            <title>{label}</title>
          </rect>
        );
      })}

      {lane2.map(({ e, from, width, label }) => {
        const ink = INK[e.kind as keyof typeof INK] ?? INK.activity;
        const moving = e.kind === 'activity';
        const y = moving ? top + (h - top) * 0.32 : top + 1;
        const height = moving ? (h - top) * 0.36 : h - top - 3;
        return (
          <rect
            key={e.id}
            x={from}
            y={y}
            width={width}
            height={height}
            fill={ink}
            fillOpacity={moving ? 0.55 : 1}
          >
            <title>{label}</title>
          </rect>
        );
      })}

      {/* What has not happened yet. */}
      {now < 1440 && (
        <>
          <rect x={now} y={0} width={1440 - now} height={h} fill="var(--color-surface-low)" fillOpacity={0.72} />
          <line
            x1={now}
            x2={now}
            y1={-2}
            y2={h + 2}
            stroke="var(--color-gold)"
            strokeWidth={1.5}
            vectorEffect="non-scaling-stroke"
          />
        </>
      )}
    </svg>
  );
}

/** The hours above a column of strips: 00, 03 … 24. */
export function DayAxis({ className }: { className?: string }) {
  return (
    <div className={cx('relative h-4 font-mono text-[10px] text-outline', className)} aria-hidden>
      {Array.from({ length: 9 }, (_, i) => i * 3).map((hour) => (
        <span
          key={hour}
          className="absolute top-0 -translate-x-1/2 first:translate-x-0 last:-translate-x-full"
          style={{ left: `${(hour / 24) * 100}%` }}
        >
          {String(hour).padStart(2, '0')}
        </span>
      ))}
    </div>
  );
}

export function StripLegend({ className }: { className?: string }) {
  return (
    <ul className={cx('flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-outline', className)}>
      {STRIP_LEGEND.map((item) => (
        <li key={item.label} className="flex items-center gap-1.5">
          <span className="h-2.5 w-3.5 rounded-[2px]" style={{ background: item.ink }} />
          {item.label}
        </li>
      ))}
      <li className="flex items-center gap-1.5">
        <span className="h-3 w-px bg-gold" />
        Now
      </li>
    </ul>
  );
}
