'use client';

import { useQueries } from '@tanstack/react-query';
import Link from 'next/link';
import { DayAxis, DayStrip, StripLegend } from '@/components/day-strip';
import { CoatThumb } from '@/components/horse-rows';
import { Icon, type IconName } from '@/components/icons';
import {
  ago,
  cx,
  duration,
  Empty,
  ErrorText,
  Loading,
  PageHeader,
  Panel,
  percent,
  time,
  type Tone,
} from '@/components/ui';
import { api } from '@/lib/api';
import { aiState, seenLabel, type AiState } from '@/lib/camera-state';
import { useConversations, useHorses, useStalls } from '@/lib/queries';
import { alerts, useServerHealth, type Alert } from '@/lib/server-health';
import type { Horse, HorseDay, HorseEvent, Stall } from '@/lib/types';

type Row = { horse: Horse; stall: Stall | null; ai: AiState; day?: HorseDay; events?: HorseEvent[] };

interface Attention {
  tone: Tone;
  icon: IconName;
  title: string;
  detail: string;
  href: string;
  action: string;
}

/**
 * The first page after signing in: whether every horse and every part of
 * the system is fine, and each horse's day so far on one chart.
 */
export default function OverviewPage() {
  const horses = useHorses();
  const stalls = useStalls(15_000);
  const health = useServerHealth();
  const inbox = useConversations({ status: 'open' });

  const list = horses.data ?? [];
  const days = useQueries({
    queries: list.map((h) => ({
      queryKey: ['horse', h.id, 'day', 'today'],
      queryFn: () => api<HorseDay>(`/admin/horses/${h.id}/day`),
      refetchInterval: 60_000,
    })),
  });
  const events = useQueries({
    queries: list.map((h) => ({
      queryKey: ['horse', h.id, 'events', 'today'],
      queryFn: () => api<HorseEvent[]>(`/admin/horses/${h.id}/events`),
      refetchInterval: 60_000,
    })),
  });

  const rows: Row[] = list
    .map((horse, i) => {
      const stall = stalls.data?.find((s) => s.horse?.id === horse.id) ?? null;
      return {
        horse,
        stall,
        ai: stall ? aiState(stall) : ({ kind: 'no-camera' } as const),
        day: days[i]?.data,
        events: events[i]?.data,
      };
    })
    .sort((a, b) => (a.stall?.code ?? '~').localeCompare(b.stall?.code ?? '~', undefined, { numeric: true }));

  const unread = (inbox.data ?? []).filter((c) => c.unread);
  const serverAlerts = health.data ? alerts(health.data) : [];
  const attention = needsAttention(rows, serverAlerts, unread.length, unread[0]);
  const watching = rows.filter((r) => r.ai.kind === 'watching').length;
  const keyed = rows.filter((r) => r.ai.kind === 'watching' || r.ai.kind === 'offline').length;
  const horsesFlagged = new Set(
    rows.filter((r) => r.day?.alerts.length || r.ai.kind === 'offline').map((r) => r.horse.id),
  ).size;
  const host = health.data && 'available' in health.data.host && health.data.host.available ? health.data.host : null;
  const serverTone: Tone = serverAlerts.some((a) => a.level === 'critical')
    ? 'danger'
    : serverAlerts.length
      ? 'warn'
      : 'ok';

  const today = new Date().toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <>
      <PageHeader title="Overview" subtitle={`${today} · the stable and the system, as of now.`} />

      <div className="mb-6 grid grid-cols-2 overflow-hidden rounded-[14px] border border-surface-high bg-surface-low lg:grid-cols-4">
        <StatusCell
          href="/horses"
          label="Horses"
          value={String(rows.length)}
          note={horsesFlagged ? `${horsesFlagged} need attention` : 'All settled'}
          tone={horsesFlagged ? 'warn' : 'ok'}
        />
        <StatusCell
          href="/monitor"
          label="AI watching"
          value={`${watching}/${keyed}`}
          note={
            keyed - watching
              ? `${keyed - watching} camera${keyed - watching > 1 ? 's' : ''} quiet`
              : 'Every keyed camera reporting'
          }
          tone={keyed - watching ? 'danger' : 'ok'}
        />
        <StatusCell
          href="/inbox"
          label="Unread messages"
          value={String(unread.length)}
          note={unread[0] ? `Latest ${ago(unread[0].lastMessageAt)}` : 'Inbox is read'}
          tone={unread.length ? 'gold' : 'ok'}
        />
        <StatusCell
          href="/server-health"
          label="Server"
          value={host ? percent(host.cpu.usedFraction) : '—'}
          unit={host ? 'CPU' : undefined}
          note={
            serverAlerts.length
              ? `${serverAlerts.length} alert${serverAlerts.length > 1 ? 's' : ''}`
              : host
                ? `Memory ${percent(host.memory.usedFraction)} · load ${host.cpu.load[0].toFixed(1)}`
                : 'Checking…'
          }
          tone={serverTone}
        />
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <Panel
          title="Today in the stalls"
          meta="Every horse's day so far, at one scale"
          actions={
            <Link href="/monitor" className="inline-flex items-center gap-1 text-[13px] font-semibold text-gold hover:underline">
              Live monitor <Icon name="next" size={15} />
            </Link>
          }
          flush
        >
          <ErrorText error={horses.error ?? stalls.error} />
          {horses.isPending ? (
            <Loading />
          ) : rows.length ? (
            <div className="lg:overflow-x-auto">
              <div className="lg:min-w-[760px]">
                <div className="hidden grid-cols-[220px_150px_minmax(0,1fr)_76px] items-end gap-4 border-b lg:grid border-surface-high px-5 pb-2 pt-3">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-outline">Horse</span>
                  <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-outline">Now</span>
                  <DayAxis />
                  <span className="text-right text-[11px] font-semibold uppercase tracking-[0.06em] text-outline">Wellness</span>
                </div>
                <ul className="divide-y divide-surface-high/80">
                  {rows.map((row) => (
                    <HorseRow key={row.horse.id} row={row} />
                  ))}
                </ul>
              </div>
            </div>
          ) : (
            <Empty>No horses yet. Add one under Horses.</Empty>
          )}
          <div className="border-t border-surface-high px-5 py-3">
            <StripLegend />
          </div>
        </Panel>

        <Panel title="Needs attention" meta={attention.length ? `${attention.length}` : undefined} flush>
          {attention.length ? (
            <ul className="divide-y divide-surface-high/80">
              {attention.map((item, i) => (
                <li key={i}>
                  <Link href={item.href} className="group flex gap-3 px-5 py-3.5 hover:bg-surface-mid/60">
                    <span
                      className={cx(
                        'mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg',
                        item.tone === 'danger' && 'bg-danger/12 text-danger',
                        item.tone === 'warn' && 'bg-warn/12 text-warn',
                        item.tone === 'gold' && 'bg-gold/12 text-gold',
                        item.tone === 'neutral' && 'bg-surface-high text-muted',
                      )}
                    >
                      <Icon name={item.icon} size={16} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold leading-snug">{item.title}</span>
                      <span className="mt-0.5 block text-[13px] leading-snug text-outline">{item.detail}</span>
                      <span className="mt-1.5 inline-flex items-center gap-0.5 text-xs font-semibold text-gold opacity-80 group-hover:opacity-100">
                        {item.action} <Icon name="next" size={13} />
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="flex flex-col items-center gap-2 px-5 py-10 text-center">
              <span className="flex size-9 items-center justify-center rounded-full bg-ok/12 text-ok">
                <Icon name="check" />
              </span>
              <p className="text-sm font-semibold">All clear</p>
              <p className="text-[13px] text-outline">Every horse is watched and the server is healthy.</p>
            </div>
          )}
        </Panel>
      </div>
    </>
  );
}

function StatusCell({
  href,
  label,
  value,
  unit,
  note,
  tone,
}: {
  href: string;
  label: string;
  value: string;
  unit?: string;
  note: string;
  tone: Tone;
}) {
  return (
    <Link
      href={href}
      className="group flex flex-col gap-1 border-surface-high px-5 py-4 transition-colors hover:bg-surface-mid/70 [&:not(:last-child)]:border-r max-lg:[&:nth-child(2)]:border-r-0 max-lg:[&:nth-child(-n+2)]:border-b"
    >
      <span className="text-[13px] font-semibold text-muted">{label}</span>
      <span className="flex items-baseline gap-1.5">
        <span className="text-[28px] font-semibold leading-none tracking-[-0.03em]">{value}</span>
        {unit && <span className="font-mono text-xs text-outline">{unit}</span>}
      </span>
      <span
        className={cx(
          'flex items-center gap-1.5 text-[13px]',
          tone === 'danger' ? 'text-danger' : tone === 'warn' ? 'text-warn' : tone === 'gold' ? 'text-gold' : 'text-outline',
        )}
      >
        {tone !== 'ok' && <span className="size-1.5 rounded-full bg-current" />}
        {note}
      </span>
    </Link>
  );
}

function HorseRow({ row }: { row: Row }) {
  const { horse, stall, ai, day, events } = row;
  const alert = day?.alerts[0];
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2.5 px-5 py-3 lg:grid-cols-[220px_150px_minmax(0,1fr)_76px] transition-colors hover:bg-surface-mid/50">
      <Link href={`/horses/${horse.id}`} className="group flex min-w-0 items-center gap-3">
        <CoatThumb coat={horse.coatPreset} />
        <span className="min-w-0">
          <span className="block truncate font-serif text-[17px] leading-tight group-hover:text-gold">
            {horse.name}
          </span>
          <span className="block truncate text-xs text-outline">
            <span className="font-mono">{stall?.code ?? 'no stall'}</span>
            {horse.owner && ` · ${horse.owner.fullName}`}
          </span>
        </span>
      </Link>
      <NowCell ai={ai} alert={alert} />
      <div className="col-span-2 min-w-0 lg:col-span-1">{events ? <DayStrip events={events} /> : <div className="h-[30px] rounded bg-surface-mid" />}</div>
      <span className="hidden text-right font-mono text-sm text-muted lg:block">{day ? percent(day.wellness) : '—'}</span>
    </li>
  );
}

function NowCell({ ai, alert }: { ai: AiState; alert?: HorseDay['alerts'][number] }) {
  if (alert) {
    return (
      <span className="flex flex-col">
        <span className="text-sm font-semibold text-danger">Lying {duration(alert.minutes)}</span>
        <span className="text-xs text-outline">since {time(alert.since)}</span>
      </span>
    );
  }
  switch (ai.kind) {
    case 'watching':
      return (
        <span className="flex flex-col">
          <span className="flex items-center gap-1.5 text-sm font-semibold">
            <span className="size-1.5 rounded-full bg-ok" />
            {seenLabel(ai.status)}
          </span>
          <span className="text-xs text-outline">
            {ai.status.person ? 'Person in stall' : ai.status.confidence !== null ? `AI ${percent(ai.status.confidence)} sure` : 'AI watching'}
          </span>
        </span>
      );
    case 'offline':
      return (
        <span className="flex flex-col">
          <span className="flex items-center gap-1.5 text-sm font-semibold text-danger">
            <span className="size-1.5 rounded-full bg-danger" />
            AI offline
          </span>
          <span className="text-xs text-outline">heard {ago(ai.camera.lastSeenAt)}</span>
        </span>
      );
    case 'no-key':
      return (
        <span className="flex flex-col">
          <span className="text-sm font-semibold text-muted">Camera only</span>
          <span className="text-xs text-outline">no AI key</span>
        </span>
      );
    default:
      return <span className="text-sm text-outline">No camera</span>;
  }
}

function needsAttention(
  rows: Row[],
  serverAlerts: Alert[],
  unread: number,
  latest?: { id: string; contactName: string; subject: string },
): Attention[] {
  const items: Attention[] = [];
  for (const r of rows) {
    for (const a of r.day?.alerts ?? []) {
      items.push({
        tone: 'danger',
        icon: 'alert',
        title: `${r.horse.name} lying down for ${duration(a.minutes)}`,
        detail: `Since ${time(a.since)}, longer than usual. Check on the horse and tell the owner.`,
        href: `/horses/${r.horse.id}`,
        action: 'Open horse',
      });
    }
  }
  for (const a of serverAlerts.filter((a) => a.level === 'critical')) {
    items.push({ tone: 'danger', icon: 'server', title: a.title, detail: a.detail ?? 'On the server', href: '/server-health', action: 'Server health' });
  }
  for (const r of rows.filter((r) => r.ai.kind === 'offline')) {
    const camera = r.ai.kind === 'offline' ? r.ai.camera : null;
    items.push({
      tone: 'warn',
      icon: 'camera',
      title: `AI not reporting for ${r.horse.name}`,
      detail: `${camera?.name ?? 'Camera'} in stall ${r.stall?.code} last heard ${ago(camera?.lastSeenAt ?? null)}.`,
      href: '/stalls',
      action: 'Check camera',
    });
  }
  if (unread) {
    items.push({
      tone: 'gold',
      icon: 'inbox',
      title: `${unread} unread message${unread > 1 ? 's' : ''}`,
      detail: latest ? `Latest from ${latest.contactName}: ${latest.subject}` : 'In the inbox',
      href: latest && unread === 1 ? `/inbox/${latest.id}` : '/inbox',
      action: 'Open inbox',
    });
  }
  for (const a of serverAlerts.filter((a) => a.level === 'warning')) {
    items.push({ tone: 'warn', icon: 'server', title: a.title, detail: a.detail ?? 'On the server', href: '/server-health', action: 'Server health' });
  }
  const noCamera = rows.filter((r) => r.ai.kind === 'no-camera' || r.ai.kind === 'no-key');
  if (noCamera.length) {
    items.push({
      tone: 'neutral',
      icon: 'stalls',
      title: `${noCamera.length} horse${noCamera.length > 1 ? 's' : ''} not watched by the AI`,
      detail: noCamera.map((r) => r.horse.name).join(', '),
      href: '/stalls',
      action: 'Stalls & cameras',
    });
  }
  return items;
}
