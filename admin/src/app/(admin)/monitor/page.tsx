'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { DayAxis, DayStrip, StripLegend } from '@/components/day-strip';
import { describeEvent } from '@/components/horse-rows';
import { Icon } from '@/components/icons';
import { LiveVideo } from '@/components/live-player';
import {
  ago,
  Badge,
  Button,
  cx,
  Empty,
  ErrorText,
  Loading,
  PageHeader,
  percent,
  Segmented,
  time,
} from '@/components/ui';
import { ZoneBox } from '@/components/zone-editor';
import { aiState, liveStatus } from '@/lib/camera-state';
import { useHorseEvents, useStalls } from '@/lib/queries';
import { sightForPlayback, statusForPlayback } from '@/lib/playback-status';
import { useCameraSights } from '@/lib/realtime';
import type { Camera, EventKind, SightBox, Stall, VisionStatus } from '@/lib/types';

/** A detection this recent is marked as new. */
const NEW_FOR_MS = 2 * 60 * 1000;

const KINDS: { value: EventKind | 'all'; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'posture', label: 'Posture' },
  { value: 'drink', label: 'Drinking' },
  { value: 'feed', label: 'Feeding' },
  { value: 'activity', label: 'Activity' },
  { value: 'care', label: 'Care' },
  { value: 'away', label: 'Away' },
];

type Watched = Stall & { horse: NonNullable<Stall['horse']> };

/**
 * Every horse's stall camera at once, with what the AI sees drawn over it
 * and today's detections underneath, so an admin can watch the whole stable
 * without opening each horse.
 */
export default function MonitorPage() {
  const stalls = useStalls(15_000);
  const [kind, setKind] = useState<EventKind | 'all'>('all');
  const [video, setVideo] = useState(true);
  const [dense, setDense] = useState(false);

  const watched = (stalls.data ?? [])
    .filter((s): s is Watched => !!s.horse)
    .sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }));
  const unwatched = watched.filter((s) => !s.cameras.some((c) => c.streamUrl)).length;
  const reporting = watched.filter((s) => aiState(s).kind === 'watching').length;

  return (
    <>
      <PageHeader
        title="Live monitor"
        subtitle={`Every stall camera, with what the AI detects as it happens. ${reporting} of ${watched.length} stalls reporting.`}
        actions={
          <>
            <Segmented
              label="Tile size"
              value={dense ? 'dense' : 'large'}
              onChange={(v) => setDense(v === 'dense')}
              options={[
                { value: 'large', label: 'Large' },
                { value: 'dense', label: 'Wall' },
              ]}
            />
            <Button onClick={() => setVideo(!video)}>
              <Icon name={video ? 'eye' : 'camera'} size={16} />
              {video ? 'Hide video' : 'Show video'}
            </Button>
          </>
        }
      />
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Segmented label="Detections shown" options={KINDS} value={kind} onChange={setKind} />
        <StripLegend />
      </div>
      <ErrorText error={stalls.error} />
      {stalls.isPending ? (
        <Loading />
      ) : watched.length ? (
        <>
          <div
            className={cx(
              'grid gap-4',
              dense ? 'sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4' : 'md:grid-cols-2 2xl:grid-cols-3',
            )}
          >
            {watched.map((stall) => (
              <HorseTile key={stall.id} stall={stall} kind={kind} video={video} dense={dense} />
            ))}
          </div>
          {unwatched > 0 && (
            <p className="mt-4 text-sm text-outline">
              {unwatched} {unwatched === 1 ? 'horse has' : 'horses have'} no camera with a stream
              address. Add one under{' '}
              <Link href="/stalls" className="text-gold hover:underline">
                Stalls &amp; cameras
              </Link>
              .
            </p>
          )}
        </>
      ) : (
        <Empty>No horses are in a stall yet.</Empty>
      )}
    </>
  );
}

function HorseTile({
  stall,
  kind,
  video,
  dense,
}: {
  stall: Watched;
  kind: EventKind | 'all';
  video: boolean;
  dense: boolean;
}) {
  const cameras = stall.cameras.filter((c) => c.streamUrl);
  const [cameraId, setCameraId] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const camera = cameras.find((c) => c.id === cameraId) ?? cameras[0];
  const ai = aiState(stall);
  // The keyed camera is the one whose pipeline reports; prefer its status.
  const reporting = stall.cameras.find((c) => c.keyPrefix) ?? camera;
  const status = liveStatus(reporting);
  const events = useHorseEvents(stall.horse.id);

  const shown = (events.data ?? [])
    .filter((e) => kind === 'all' || e.kind === kind)
    .slice()
    .reverse();
  const listed = all ? shown : shown.slice(0, dense ? 3 : 5);

  return (
    <article className="flex flex-col overflow-hidden rounded-[14px] border border-surface-high bg-surface-low">
      <header className="flex items-center justify-between gap-2 px-4 py-3">
        <div className="min-w-0">
          <Link
            href={`/horses/${stall.horse.id}`}
            className="block truncate font-serif text-lg leading-tight hover:text-gold"
          >
            {stall.horse.name}
          </Link>
          <p className="truncate text-xs text-outline">
            <span className="font-mono">{stall.code}</span>
            {stall.horse.owner && ` · ${stall.horse.owner.fullName}`}
          </p>
        </div>
        {ai.kind === 'watching' ? (
          <Badge tone="ok">AI watching</Badge>
        ) : ai.kind === 'offline' ? (
          <span title={`Last heard ${ago(ai.camera.lastSeenAt)}`}>
            <Badge tone="danger">AI offline</Badge>
          </span>
        ) : (
          <Badge>No AI</Badge>
        )}
      </header>

      {cameras.length > 1 && (
        <div className="flex flex-wrap gap-1 px-4 pb-2">
          {cameras.map((c) => (
            <Button
              key={c.id}
              size="sm"
              variant={c.id === camera?.id ? 'secondary' : 'ghost'}
              onClick={() => setCameraId(c.id)}
            >
              {c.name}
            </Button>
          ))}
        </div>
      )}

      {video && (
        <div className="px-2">
          {camera ? (
            <MonitorVideo
              key={camera.id}
              camera={camera}
              status={camera.id === reporting?.id ? status : null}
            />
          ) : (
            <p className="flex aspect-video items-center justify-center rounded-[10px] bg-surface-lowest text-sm text-outline">
              No camera stream
            </p>
          )}
        </div>
      )}
      {!video && status && (
        <div className="relative mx-4 min-h-8">
          <SeenChips status={status} inline />
        </div>
      )}

      <div className="px-4 pt-3">
        <DayAxis className="mb-0.5" />
        <DayStrip events={events.data ?? []} />
      </div>

      <div className="flex flex-1 flex-col px-4 pb-3 pt-3">
        {events.isPending ? (
          <Loading />
        ) : listed.length ? (
          <ul className={cx('divide-y divide-surface-high/70 text-[13px]', all && 'max-h-64 overflow-y-auto')}>
            {listed.map((e) => {
              const fresh = Date.now() - new Date(e.startedAt).getTime() < NEW_FOR_MS;
              return (
                <li
                  key={e.id}
                  className={cx('flex items-center gap-3 rounded py-1.5', fresh && 'animate-lit text-gold')}
                >
                  <span className="w-[86px] shrink-0 whitespace-nowrap font-mono text-xs text-outline">
                    {time(e.startedAt)}
                    {e.endedAt && `–${time(e.endedAt)}`}
                  </span>
                  <span className="min-w-0 flex-1 truncate">
                    <span className="capitalize text-muted">{e.kind}</span>
                    <span className="text-outline"> · {describeEvent(e)}</span>
                  </span>
                  {e.source === 'admin' ? (
                    <Badge tone="gold">Admin</Badge>
                  ) : (
                    e.confidence !== null && (
                      <span className="font-mono text-[11px] text-outline">{percent(e.confidence)}</span>
                    )
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="py-2 text-[13px] text-outline">
            {kind === 'all' ? 'Nothing detected yet today.' : 'None of these today.'}
          </p>
        )}
        {shown.length > listed.length || all ? (
          <button
            onClick={() => setAll(!all)}
            className="mt-2 self-start text-xs font-semibold text-gold hover:underline"
          >
            {all ? 'Show fewer' : `All ${shown.length} detections today`}
          </button>
        ) : null}
        <ErrorText error={events.error} />
      </div>
    </article>
  );
}

function MonitorVideo({ camera, status }: { camera: Camera; status: VisionStatus | null }) {
  const [history, setHistory] = useState<VisionStatus[]>([]);
  // Every frame the pipeline analysed, with its boxes; an older pipeline sends none.
  const sights = useCameraSights(camera.id);

  useEffect(() => {
    if (!status) {
      setHistory([]);
      return;
    }
    setHistory((previous) => {
      if (previous.some((item) => item.at === status.at)) return previous;
      const cutoff = Date.parse(status.at) - 120_000;
      return [...previous.filter((item) => Date.parse(item.at) >= cutoff), status];
    });
  }, [status]);

  return (
    <LiveVideo
      cameraId={camera.id}
      renderOverlay={(playbackTime) => {
        const seen = status ? sightForPlayback(sights, playbackTime) : null;
        const shown = seen ?? (status ? statusForPlayback(history, playbackTime) : null);
        return (
          <>
            {camera.zones?.map((zone) => (
              <ZoneBox
                key={zone.id}
                zone={zone}
                active={
                  (zone.kind === 'feed' && shown?.doing === 'eating') ||
                  (zone.kind === 'water' && shown?.doing === 'drinking')
                }
              />
            ))}
            {seen && <SightBoxes boxes={seen.boxes} />}
            {shown && <SeenChips status={shown} />}
          </>
        );
      }}
    />
  );
}

const BOX_STYLE: Record<SightBox['label'], { color: string; name: string }> = {
  standing: { color: '#9cc994', name: 'Standing' },
  lying_down: { color: '#a99be6', name: 'Lying' },
  person: { color: '#ffffff', name: 'Person' },
  head: { color: '#ecbf84', name: 'Head' },
};

/** The boxes the model found in the frame shown (the video fills the picture, so fractions map straight on). */
function SightBoxes({ boxes }: { boxes: SightBox[] }) {
  return (
    <>
      {boxes.map(({ label, score, box: [x1, y1, x2, y2] }, i) => {
        const style = BOX_STYLE[label];
        return (
          <div
            key={i}
            className="pointer-events-none absolute rounded-sm border-2"
            style={{
              left: `${x1 * 100}%`,
              top: `${y1 * 100}%`,
              width: `${(x2 - x1) * 100}%`,
              height: `${(y2 - y1) * 100}%`,
              borderColor: style.color,
            }}
          >
            {label !== 'head' && (
              <span
                className="absolute bottom-0 left-0 whitespace-nowrap px-1 font-mono text-[10px] font-medium leading-4 text-black"
                style={{ background: style.color }}
              >
                {style.name} {percent(score)}
              </span>
            )}
          </div>
        );
      })}
    </>
  );
}

type Seen = Pick<VisionStatus, 'posture' | 'confidence' | 'person' | 'horse' | 'doing'>;

/** Vision status for the time shown in the video. */
function SeenChips({ status, inline }: { status: Seen; inline?: boolean }) {
  const chips: { label: string; tone: string }[] = [];
  if (status.horse === false) {
    chips.push({ label: 'Horse out of stall', tone: 'bg-surface-high text-on-surface' });
  } else if (status.posture) {
    chips.push({
      label: `${status.posture === 'lying_down' ? 'Lying down' : 'Standing'}${
        status.confidence !== null ? ` ${percent(status.confidence)}` : ''
      }`,
      tone: status.posture === 'lying_down' ? 'bg-ink-lie text-black' : 'bg-ok text-black',
    });
  }
  if (status.doing === 'eating') chips.push({ label: 'Eating', tone: 'bg-ink-feed text-black' });
  if (status.doing === 'drinking') chips.push({ label: 'Drinking', tone: 'bg-ink-water text-black' });
  if (status.person) chips.push({ label: 'Person in stall', tone: 'bg-white text-black' });
  if (!chips.length) return null;
  return (
    <div
      className={cx(
        'pointer-events-none flex flex-wrap gap-1',
        inline ? 'py-1' : 'absolute left-2 top-2',
      )}
    >
      {chips.map((c) => (
        <span
          key={c.label}
          className={cx('rounded-full px-2 py-0.5 text-[11px] font-bold shadow', c.tone)}
        >
          {c.label}
        </span>
      ))}
    </div>
  );
}
