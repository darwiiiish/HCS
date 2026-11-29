'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ReactNode, useState } from 'react';
import { DayAxis, DayStrip, StripLegend } from '@/components/day-strip';
import { EventFormModal } from '@/components/event-form';
import { HorseFormModal } from '@/components/horse-form';
import { coatLabel, describeEvent } from '@/components/horse-rows';
import { Icon } from '@/components/icons';
import { RecordingModal } from '@/components/recording-player';
import { ReportFormModal } from '@/components/report-form';
import {
  Badge,
  Button,
  dateTime,
  duration,
  Empty,
  ErrorText,
  Loading,
  Meter,
  PageHeader,
  Panel,
  percent,
  span,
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
import type { DailyReport, HorseDay } from '@/lib/types';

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
  const [allReports, setAllReports] = useState(false);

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
  const d = day.data;
  const drank = d ? d.hydration.events.reduce((s, e) => s + e.seconds, 0) : 0;
  const ate = d ? d.nutrition.feeds.reduce((s, e) => s + e.seconds, 0) : 0;
  const active = d ? d.activity.sessions.reduce((s, e) => s + e.minutes, 0) / 60 : 0;

  return (
    <>
      <PageHeader
        back={{ href: '/horses', label: 'Horses' }}
        title={h.name}
        actions={
          <>
            <Button variant="ghost" onClick={() => setEditing(true)}>
              Edit
            </Button>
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
            <Button variant="primary" onClick={() => setRecording(true)}>
              <Icon name="plus" size={16} />
              Record event
            </Button>
          </>
        }
      >
        <dl className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm">
          <Fact label="Stall">
            <span className="font-mono">{h.stall?.code ?? '—'}</span>
          </Fact>
          <Fact label="Owner">
            {h.owner ? (
              <Link href={`/users/${h.owner.id}`} className="hover:text-gold">
                {h.owner.fullName}
              </Link>
            ) : (
              'Unassigned'
            )}
          </Fact>
          <Fact label="Groom">{h.groomName || '—'}</Fact>
          <span className="text-outline">
            {[
              h.breed,
              `${h.age} years`,
              `${h.heightHands} hh`,
              h.discipline || null,
              `${coatLabel(h.coatPreset)} coat`,
            ]
              .filter(Boolean)
              .join(' · ')}
          </span>
        </dl>
      </PageHeader>
      <ErrorText error={remove.error ?? removeEvent.error ?? regenerate.error} />

      {d?.alerts.map((alert) => (
        <p
          key={alert.kind}
          role="alert"
          className="mb-4 flex items-start gap-3 rounded-[14px] border border-danger/40 bg-danger/10 px-4 py-3 text-sm"
        >
          <Icon name="alert" className="mt-0.5 shrink-0 text-danger" />
          <span>
            <span className="font-semibold text-danger">
              Lying down for {duration(alert.minutes)}
            </span>
            <span className="text-muted">
              {' '}
              since {time(alert.since)}, longer than usual. Check on {h.name} and tell the owner.
            </span>
          </span>
        </p>
      ))}

      <div className="mb-6 grid gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
        <div className="relative min-h-56 overflow-hidden rounded-[14px] border border-surface-high bg-surface-low">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`/coats/${h.coatPreset}.jpg`}
            alt={`${h.name}'s 3D coat in the app`}
            className="absolute inset-0 h-full w-full object-cover object-[45%_50%]"
          />
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/55 to-transparent px-4 pb-4 pt-12">
            {d && <NowLine day={d} />}
            <VisionBadge vision={d?.vision ?? null} />
          </div>
        </div>

        <Panel
          title="Today"
          meta={d ? `Wellness ${percent(d.wellness)}` : undefined}
          actions={
            !!d?.away.length && (
              <span className="text-xs text-outline">
                Out of the stall {d.away.map((a) => `${time(a.at)}–${time(a.until)}`).join(', ')}
              </span>
            )
          }
        >
          {day.isPending ? (
            <Loading />
          ) : d ? (
            <>
              <div className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4">
                <Vital
                  label="Drinking"
                  ink="bg-ink-water"
                  value={span(drank)}
                  goal={span(d.hydration.targetSeconds)}
                  progress={[drank, d.hydration.targetSeconds]}
                />
                <Vital
                  label="Eating"
                  ink="bg-ink-feed"
                  value={span(ate)}
                  goal={span(d.nutrition.targetSeconds)}
                  progress={[ate, d.nutrition.targetSeconds]}
                />
                <Vital
                  label="Out & active"
                  ink="bg-ink-move"
                  value={`${active.toFixed(1)} h`}
                  goal={`${d.activity.goalHours} h`}
                  progress={[active, d.activity.goalHours]}
                />
                <Vital
                  label="Care visits"
                  ink="bg-ink-care"
                  value={String(d.care.entries.length)}
                  goal={String(d.care.scheduled)}
                  progress={[d.care.entries.length, d.care.scheduled]}
                />
              </div>
              <div className="mt-7">
                <DayAxis className="mb-1" />
                <DayStrip events={events.data ?? []} tall />
                <StripLegend className="mt-3" />
              </div>
            </>
          ) : (
            <ErrorText error={day.error} />
          )}
        </Panel>
      </div>

      <Panel
        title="Today's events"
        meta={events.data ? `${events.data.length}` : undefined}
        className="mb-6"
        flush
      >
        {events.isPending ? (
          <Loading />
        ) : events.data?.length ? (
          <div className="max-h-[440px] overflow-y-auto">
            <Table head={['Time', 'What', 'Details', 'Source', '']} bare>
              {events.data
                .slice()
                .reverse()
                .map((event) => (
                  <tr key={event.id} className="group">
                    <td className="whitespace-nowrap px-4 py-2 font-mono text-[13px] text-muted">
                      {time(event.startedAt)}
                      {event.endedAt && `–${time(event.endedAt)}`}
                    </td>
                    <td className="px-4 py-2">
                      <span className="flex items-center gap-2 capitalize">
                        <span
                          className="size-2.5 rounded-[3px]"
                          style={{ background: KIND_INK[event.kind] }}
                        />
                        {event.kind}
                      </span>
                    </td>
                    <td className="px-4 py-2 text-muted">{describeEvent(event)}</td>
                    <td className="px-4 py-2">
                      {event.source === 'admin' ? (
                        <Badge tone="gold">Admin</Badge>
                      ) : (
                        <span className="font-mono text-xs text-outline">
                          AI{event.confidence !== null && ` ${percent(event.confidence)}`}
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-1.5 text-right">
                      {typeof event.data.clip === 'string' && (
                        <Button
                          size="sm"
                          onClick={() =>
                            setWatching({
                              file: event.data.clip as string,
                              title: `${event.kind}: ${describeEvent(event)}, ${time(event.startedAt)}`,
                            })
                          }
                        >
                          <Icon name="play" size={11} />
                          Clip
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        className="ml-1 opacity-0 group-focus-within:opacity-100 group-hover:opacity-100"
                        onClick={() => confirm('Delete this event?') && removeEvent.mutate(event.id)}
                      >
                        Delete
                      </Button>
                    </td>
                  </tr>
                ))}
            </Table>
          </div>
        ) : (
          <Empty>Nothing seen yet today. Detections from the stall camera appear here live.</Empty>
        )}
      </Panel>

      <Panel
        title="Daily reports"
        meta="One is filed after each day ends"
        actions={
          (reports.data?.length ?? 0) > 10 && (
            <Button size="sm" variant="ghost" onClick={() => setAllReports(!allReports)}>
              {allReports ? 'Last 10 days' : `All ${reports.data!.length} days`}
            </Button>
          )
        }
        flush
      >
        {reports.isPending ? (
          <Loading />
        ) : reports.data?.length ? (
          <Table
            head={['Day', 'Title', 'Wellness', 'Drinking', 'Eating', 'Active', 'Care', '']}
            bare
          >
            {(allReports ? reports.data : reports.data.slice(0, 10)).map((report) => (
              <tr key={report.date} className="group">
                <td className="whitespace-nowrap px-4 py-2 font-mono text-[13px] text-muted">
                  {report.date}
                </td>
                <td className="px-4 py-2">
                  <span className="flex flex-wrap items-center gap-2">
                    {report.title}
                    {report.provisional && <Badge tone="gold">So far today</Badge>}
                    {report.edited && <Badge>Edited</Badge>}
                  </span>
                </td>
                <td className="px-4 py-2 font-mono text-[13px]">{percent(report.wellness)}</td>
                <td className="whitespace-nowrap px-4 py-2 font-mono text-[13px] text-muted">
                  {span(report.drinkingSeconds)} · {report.drinks}×
                </td>
                <td className="whitespace-nowrap px-4 py-2 font-mono text-[13px] text-muted">
                  {span(report.eatingSeconds)} · {report.meals}×
                </td>
                <td className="whitespace-nowrap px-4 py-2 font-mono text-[13px] text-muted">
                  {report.activeHours}/{report.activeGoalHours} h
                </td>
                <td className="px-4 py-2 font-mono text-[13px] text-muted">
                  {report.careVisits}/{report.careScheduled}
                </td>
                <td className="whitespace-nowrap px-4 py-1.5 text-right">
                  {!report.provisional && (
                    <span className="opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
                      <Button size="sm" variant="ghost" onClick={() => setEditingReport(report)}>
                        Edit
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => regenerate.mutate(report.date)}>
                        Rebuild
                      </Button>
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </Table>
        ) : (
          <Empty>No reports yet. One is filed after each day ends.</Empty>
        )}
      </Panel>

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

/** Each kind of event in the ink the day strip draws it in. */
const KIND_INK: Record<string, string> = {
  posture: 'var(--color-ink-lie)',
  drink: 'var(--color-ink-water)',
  feed: 'var(--color-ink-feed)',
  care: 'var(--color-ink-care)',
  activity: 'var(--color-ink-move)',
  away: 'var(--color-outline-variant)',
};

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <span className="flex items-baseline gap-1.5">
      <dt className="text-outline">{label}</dt>
      <dd className="font-semibold">{children}</dd>
    </span>
  );
}

/** One of today's vitals against its goal. */
function Vital({
  label,
  value,
  goal,
  progress: [now, target],
  ink,
}: {
  label: string;
  value: string;
  goal: string;
  progress: [number, number];
  ink: string;
}) {
  return (
    <div>
      <p className="text-[13px] font-semibold text-muted">{label}</p>
      <p className="mt-1.5 flex flex-wrap items-baseline gap-x-1.5">
        <span className="text-2xl font-semibold leading-none tracking-[-0.02em]">{value}</span>
        <span className="font-mono text-xs text-outline">/ {goal}</span>
      </p>
      <div className="mt-2.5">
        <Meter value={now} goal={target} ink={ink} label={`${label}: ${value} of ${goal}`} />
      </div>
    </div>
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
    return <p className="mb-2 font-serif text-xl text-white">Out of the stall</p>;
  }
  const now = day.behaviour.at(-1);
  if (!now || now.minutes !== null) return null;
  const minutes = (Date.now() - new Date(now.at).getTime()) / 60_000;
  return (
    <p className="mb-2">
      <span className="block font-serif text-xl text-white">
        {now.kind === 'lying_down' ? 'Lying down' : now.kind === 'rolling' ? 'Rolling' : 'Standing'}
      </span>
      <span className="font-mono text-xs text-white/75">
        since {time(now.at)} · {duration(Math.max(0, minutes))}
      </span>
    </p>
  );
}
