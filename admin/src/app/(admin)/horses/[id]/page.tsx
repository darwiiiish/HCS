'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { EventFormModal } from '@/components/event-form';
import { HorseFormModal } from '@/components/horse-form';
import { coatLabel, statusLabel } from '@/components/horse-rows';
import { RecordingModal } from '@/components/recording-player';
import { ReportFormModal } from '@/components/report-form';
import {
  Badge,
  Button,
  Card,
  dateTime,
  duration,
  Empty,
  ErrorText,
  Loading,
  PageHeader,
  percent,
  Table,
  time,
} from '@/components/ui';
import {
  useApiMutation,
  useHorse,
  useHorseDay,
  useHorseEvents,
  useHorseReports,
} from '@/lib/queries';
import type { DailyReport, HorseDay, HorseEvent } from '@/lib/types';

export default function HorsePage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const horse = useHorse(id);
  const day = useHorseDay(id);
  const events = useHorseEvents(id);
  const reports = useHorseReports(id);
  const [editing, setEditing] = useState(false);
  const [recording, setRecording] = useState(false);
  const [watching, setWatching] = useState<{ file: string; title: string } | null>(null);
  const [editingReport, setEditingReport] = useState<DailyReport | null>(null);

  const remove = useApiMutation<void>(() => ({ path: `/admin/horses/${id}`, method: 'DELETE' }), [
    ['horses'],
    ['users'],
    ['stalls'],
  ]);
  const removeEvent = useApiMutation<string>(
    (eventId) => ({ path: `/admin/events/${eventId}`, method: 'DELETE' }),
    [['horse', id]],
  );
  const regenerate = useApiMutation<string>(
    (date) => ({ path: `/admin/horses/${id}/reports/${date}/regenerate`, method: 'POST' }),
    [['horse', id, 'reports']],
  );

  if (horse.isPending) return <Loading />;
  if (!horse.data) return <ErrorText error={horse.error} />;
  const h = horse.data;

  return (
    <>
      <p className="mb-2 text-sm">
        <Link href="/horses" className="text-muted hover:text-gold">
          ← Horses
        </Link>
      </p>
      <PageHeader
        title={h.name}
        subtitle={`${h.breed} · ${h.age} years · ${h.heightHands} hh · ${h.discipline || 'no discipline'}`}
        actions={
          <>
            <Button onClick={() => setEditing(true)}>Edit</Button>
            <Button
              variant="danger"
              busy={remove.isPending}
              onClick={() => {
                if (confirm(`Delete ${h.name} with all its events and reports?`)) {
                  remove.mutate(undefined, { onSuccess: () => router.replace('/horses') });
                }
              }}
            >
              Delete
            </Button>
          </>
        }
      />
      <ErrorText error={remove.error ?? removeEvent.error ?? regenerate.error} />

      <div className="mb-6 grid gap-4 lg:grid-cols-3">
        <Card>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`/coats/${h.coatPreset}.jpg`}
            alt=""
            className="mb-4 aspect-video w-full rounded-xl object-cover"
          />
          <dl className="grid grid-cols-2 gap-y-2 text-sm">
            <dt className="text-muted">Owner</dt>
            <dd>
              {h.owner ? (
                <Link href={`/users/${h.owner.id}`} className="hover:text-gold">
                  {h.owner.fullName}
                </Link>
              ) : (
                <Badge>Unassigned</Badge>
              )}
            </dd>
            <dt className="text-muted">Stall</dt>
            <dd>{h.stall?.code ?? '—'}</dd>
            <dt className="text-muted">Status</dt>
            <dd>{statusLabel(h.status)}</dd>
            <dt className="text-muted">3D coat</dt>
            <dd>
              {coatLabel(h.coatPreset)} <span className="text-muted">({h.coat})</span>
            </dd>
            <dt className="text-muted">Groom</dt>
            <dd>{h.groomName || '—'}</dd>
          </dl>
        </Card>

        <Card className="lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-serif text-xl">Today</h2>
            <VisionBadge vision={day.data?.vision ?? null} />
          </div>
          {day.data?.alerts.map((alert) => (
            <p
              key={alert.kind}
              role="alert"
              className="mb-4 rounded-xl border border-danger/40 bg-danger/10 px-4 py-3 text-sm"
            >
              <span className="font-semibold text-danger">
                Lying down for {duration(alert.minutes)}
              </span>
              <span className="text-muted">
                {' '}
                since {time(alert.since)}, longer than usual. Check on {h.name} and tell the owner.
              </span>
            </p>
          ))}
          {day.data && <NowLine day={day.data} />}
          {!!day.data?.away.length && (
            <p className="mb-4 text-sm">
              <span className="font-semibold uppercase tracking-wider text-muted">Out of the stall </span>
              {day.data.away
                .map((a) => `${time(a.at)}–${time(a.until)} (${duration(a.minutes)})`)
                .join(' · ')}
            </p>
          )}
          {day.isPending ? (
            <Loading />
          ) : day.data ? (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
              <Stat label="Wellness" value={percent(day.data.wellness)} />
              <Stat
                label="Water"
                value={`${day.data.hydration.events.reduce((s, e) => s + e.litres, 0).toFixed(1)} / ${day.data.hydration.target} L`}
              />
              <Stat label="Ration eaten" value={percent(day.data.nutrition.consumed)} />
              <Stat
                label="Active"
                value={`${(day.data.activity.sessions.reduce((s, e) => s + e.minutes, 0) / 60).toFixed(1)} / ${day.data.activity.goalHours} h`}
              />
              <Stat
                label="Care"
                value={`${day.data.care.entries.length} / ${day.data.care.scheduled}`}
              />
            </div>
          ) : (
            <ErrorText error={day.error} />
          )}
        </Card>
      </div>

      <Card className="mb-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-serif text-xl">Today&apos;s events</h2>
          <Button variant="primary" onClick={() => setRecording(true)}>
            Record event
          </Button>
        </div>
        {events.isPending ? (
          <Loading />
        ) : events.data?.length ? (
          <Table head={['Time', 'What', 'Details', 'Source', '']}>
            {events.data.map((event) => (
              <tr key={event.id}>
                <td className="px-4 py-2 tabular-nums">
                  {time(event.startedAt)}
                  {event.endedAt && `–${time(event.endedAt)}`}
                </td>
                <td className="px-4 py-2 capitalize">{event.kind}</td>
                <td className="px-4 py-2 text-muted">{describe(event)}</td>
                <td className="px-4 py-2">
                  <Badge tone={event.source === 'vision' ? 'neutral' : 'gold'}>
                    {event.source}
                    {event.confidence !== null && ` ${percent(event.confidence)}`}
                  </Badge>
                </td>
                <td className="px-4 py-2 text-right">
                  {typeof event.data.clip === 'string' && (
                    <Button
                      variant="ghost"
                      onClick={() =>
                        setWatching({ file: event.data.clip as string, title: `Visit at ${time(event.startedAt)}` })
                      }
                    >
                      Watch recording
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    onClick={() => confirm('Delete this event?') && removeEvent.mutate(event.id)}
                  >
                    Delete
                  </Button>
                </td>
              </tr>
            ))}
          </Table>
        ) : (
          <Empty>Nothing seen yet today. Detections from the stall camera appear here live.</Empty>
        )}
      </Card>

      <Card>
        <h2 className="mb-4 font-serif text-xl">Daily reports</h2>
        {reports.isPending ? (
          <Loading />
        ) : reports.data?.length ? (
          <Table head={['Day', 'Title', 'Wellness', 'Water', 'Active', 'Care', '']}>
            {reports.data.map((report) => (
              <tr key={report.date}>
                <td className="px-4 py-2 tabular-nums">{report.date}</td>
                <td className="px-4 py-2">
                  <span className="flex flex-wrap items-center gap-2">
                    {report.title}
                    {report.provisional && <Badge tone="gold">so far today</Badge>}
                    {report.edited && <Badge>edited</Badge>}
                  </span>
                </td>
                <td className="px-4 py-2">{percent(report.wellness)}</td>
                <td className="px-4 py-2">
                  {report.litres} / {report.litresTarget} L
                </td>
                <td className="px-4 py-2">
                  {report.activeHours} / {report.activeGoalHours} h
                </td>
                <td className="px-4 py-2">
                  {report.careVisits} / {report.careScheduled}
                </td>
                <td className="whitespace-nowrap px-4 py-2 text-right">
                  {!report.provisional && (
                    <>
                      <Button variant="ghost" onClick={() => setEditingReport(report)}>
                        Edit
                      </Button>
                      <Button variant="ghost" onClick={() => regenerate.mutate(report.date)}>
                        Rebuild
                      </Button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </Table>
        ) : (
          <Empty>No reports yet. One is filed after each day ends.</Empty>
        )}
      </Card>

      {editing && <HorseFormModal horse={h} onClose={() => setEditing(false)} />}
      {recording && <EventFormModal horseId={id} onClose={() => setRecording(false)} />}
      {watching && (
        <RecordingModal file={watching.file} title={watching.title} onClose={() => setWatching(null)} />
      )}
      {editingReport && (
        <ReportFormModal
          horseId={id}
          report={editingReport}
          onClose={() => setEditingReport(null)}
        />
      )}
    </>
  );
}

/** Whether the stall camera's YOLO pipeline is watching the horse now. */
function VisionBadge({ vision }: { vision: HorseDay['vision'] }) {
  if (!vision) return <Badge tone="gold">Live</Badge>;
  return vision.watching ? (
    <Badge tone="ok">AI watching</Badge>
  ) : (
    <span title={`Last heard ${dateTime(vision.lastSeenAt)}`}>
      <Badge tone="danger">AI offline</Badge>
    </span>
  );
}

/** What the camera last saw the horse doing, and for how long. */
function NowLine({ day }: { day: HorseDay }) {
  if (day.vision?.inStall === false) {
    return (
      <p className="mb-4 text-sm">
        <span className="font-semibold uppercase tracking-wider text-muted">Now </span>
        Out of the stall
      </p>
    );
  }
  const now = day.behaviour.at(-1);
  if (!now || now.minutes !== null) return null;
  const minutes = (Date.now() - new Date(now.at).getTime()) / 60_000;
  return (
    <p className="mb-4 text-sm">
      <span className="font-semibold uppercase tracking-wider text-muted">Now </span>
      {now.kind === 'lying_down' ? 'Lying down' : now.kind === 'rolling' ? 'Rolling' : 'Standing'}
      <span className="text-muted">
        {' '}
        since {time(now.at)} · {duration(Math.max(0, minutes))}
      </span>
    </p>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs uppercase tracking-wider text-muted">{label}</p>
      <p className="mt-1 text-lg font-semibold">{value}</p>
    </div>
  );
}

function describe(event: HorseEvent): string {
  const d = event.data as Record<string, string | number>;
  switch (event.kind) {
    case 'drink':
      return `${d.litres} L`;
    case 'feed':
      return `${d.name}, ${d.kilograms} kg`;
    case 'activity':
      return `${d.name} (${d.location ?? d.place})`;
    case 'posture':
      return String(d.posture).replace('_', ' ');
    case 'care':
      return d.note ? `${d.task}: ${d.note}` : String(d.task);
    case 'away':
      return 'Out of the stall';
  }
}
