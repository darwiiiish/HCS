'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { describeEvent } from '@/components/horse-rows';
import { LiveVideo } from '@/components/live-player';
import {
  Badge,
  Button,
  Card,
  cx,
  dateTime,
  Empty,
  ErrorText,
  Loading,
  PageHeader,
  percent,
  time,
} from '@/components/ui';
import { ZoneBox } from '@/components/zone-editor';
import { useHorseEvents, useStalls } from '@/lib/queries';
import { sightForPlayback, statusForPlayback } from '@/lib/playback-status';
import { useCameraSights } from '@/lib/realtime';
import type { Camera, EventKind, SightBox, Stall, VisionStatus } from '@/lib/types';

/** A YOLO pipeline not heard from in this long is shown as offline. */
const QUIET_AFTER_MS = 5 * 60 * 1000;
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

  const watched = (stalls.data ?? []).filter((s): s is Watched => !!s.horse);
  const unwatched = watched.filter((s) => !s.cameras.some((c) => c.streamUrl)).length;

  return (
    <>
      <PageHeader
        title="Live monitor"
        subtitle="Every horse's stall camera, with what the AI detects as it happens. Detections and the picture update live."
        actions={
          <Button onClick={() => setVideo(!video)}>{video ? 'Hide video' : 'Show video'}</Button>
        }
      />
      <div className="mb-4 flex flex-wrap gap-1">
        {KINDS.map((k) => (
          <Button
            key={k.value}
            variant={kind === k.value ? 'primary' : 'ghost'}
            onClick={() => setKind(k.value)}
          >
            {k.label}
          </Button>
        ))}
      </div>
      <ErrorText error={stalls.error} />
      {stalls.isPending ? (
        <Loading />
      ) : watched.length ? (
        <>
          <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
            {watched.map((stall) => (
              <HorseTile key={stall.id} stall={stall} kind={kind} video={video} />
            ))}
          </div>
          {unwatched > 0 && (
            <p className="mt-4 text-sm text-outline">
              {unwatched} {unwatched === 1 ? 'horse has' : 'horses have'} no camera with a stream
              address. Add one under{' '}
              <Link href="/stalls" className="text-gold">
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
}: {
  stall: Watched;
  kind: EventKind | 'all';
  video: boolean;
}) {
  const cameras = stall.cameras.filter((c) => c.streamUrl);
  const [cameraId, setCameraId] = useState<string | null>(null);
  const camera = cameras.find((c) => c.id === cameraId) ?? cameras[0];
  // The keyed camera is the one whose pipeline reports; prefer its status.
  const reporting = stall.cameras.find((c) => c.keyPrefix) ?? camera;
  const status = live(reporting);
  const events = useHorseEvents(stall.horse.id);

  const shown = (events.data ?? [])
    .filter((e) => kind === 'all' || e.kind === kind)
    .slice()
    .reverse();

  return (
    <Card className="flex flex-col">
      <div className="mb-3 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <Link
            href={`/horses/${stall.horse.id}`}
            className="font-serif text-xl hover:text-gold"
          >
            {stall.horse.name}
          </Link>
          <p className="text-xs text-muted">
            Stall {stall.code}
            {stall.horse.owner && ` · ${stall.horse.owner.fullName}`}
          </p>
        </div>
        {!reporting?.keyPrefix ? (
          <Badge>No AI</Badge>
        ) : status ? (
          <Badge tone="ok">AI watching</Badge>
        ) : (
          <span title={`Last heard ${dateTime(reporting.lastSeenAt)}`}>
            <Badge tone="danger">AI offline</Badge>
          </span>
        )}
      </div>

      {cameras.length > 1 && (
        <div className="mb-2 flex flex-wrap gap-1">
          {cameras.map((c) => (
            <Button
              key={c.id}
              variant={c.id === camera?.id ? 'primary' : 'ghost'}
              className="px-2 py-1 text-xs"
              onClick={() => setCameraId(c.id)}
            >
              {c.name}
            </Button>
          ))}
        </div>
      )}

      {video &&
        (camera ? (
          <MonitorVideo
            key={camera.id}
            camera={camera}
            status={camera.id === reporting?.id ? status : null}
          />
        ) : (
          <p className="flex aspect-video items-center justify-center rounded-xl bg-surface-low text-sm text-outline">
            No camera stream
          </p>
        ))}
      {!video && status && (
        <div className="relative mb-2 min-h-8">
          <SeenChips status={status} />
        </div>
      )}

      <div className="mt-3 flex items-center justify-between">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">
          Detections today
        </h3>
        <span className="text-xs text-outline">{shown.length}</span>
      </div>
      <div className="mt-2 max-h-56 flex-1 overflow-y-auto">
        {events.isPending ? (
          <Loading />
        ) : shown.length ? (
          <ul className="divide-y divide-surface-high text-sm">
            {shown.map((e) => {
              const fresh = Date.now() - new Date(e.startedAt).getTime() < NEW_FOR_MS;
              return (
                <li
                  key={e.id}
                  className={cx('flex items-center gap-3 py-1.5', fresh && 'text-gold')}
                >
                  <span className="w-32 shrink-0 whitespace-nowrap tabular-nums text-muted">
                    {time(e.startedAt)}
                    {e.endedAt && `–${time(e.endedAt)}`}
                  </span>
                  <span className="w-16 shrink-0 capitalize">{e.kind}</span>
                  <span className="min-w-0 flex-1 truncate text-muted">{describeEvent(e)}</span>
                  {e.source === 'admin' ? (
                    <Badge tone="gold">admin</Badge>
                  ) : (
                    e.confidence !== null && (
                      <span className="text-xs text-outline">{percent(e.confidence)}</span>
                    )
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="py-2 text-sm text-outline">
            {kind === 'all' ? 'Nothing detected yet today.' : 'None of these today.'}
          </p>
        )}
        <ErrorText error={events.error} />
      </div>
    </Card>
  );
}

/** The camera's vision status, if its pipeline has reported recently. */
function live(camera: Camera | undefined): VisionStatus | null {
  if (!camera?.visionStatus || !camera.lastSeenAt) return null;
  if (Date.now() - new Date(camera.lastSeenAt).getTime() > QUIET_AFTER_MS) return null;
  return camera.visionStatus;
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
    <LiveVideo cameraId={camera.id} renderOverlay={(playbackTime) => {
      const seen = status ? sightForPlayback(sights, playbackTime) : null;
      const shown = seen ?? (status ? statusForPlayback(history, playbackTime) : null);
      return (
        <>
          {camera.zones?.map((zone) => (
            <ZoneBox
              key={zone.id}
              zone={zone}
              active={(zone.kind === 'feed' && shown?.doing === 'eating') ||
                (zone.kind === 'water' && shown?.doing === 'drinking')}
            />
          ))}
          {seen && <SightBoxes boxes={seen.boxes} />}
          {shown && <SeenChips status={shown} />}
        </>
      );
    }} />
  );
}

const BOX_STYLE: Record<SightBox['label'], { color: string; name: string }> = {
  standing: { color: '#4ade80', name: 'Standing' },
  lying_down: { color: '#f87171', name: 'Lying' },
  person: { color: '#ffffff', name: 'Person' },
  head: { color: '#facc15', name: 'Head' },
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
                className="absolute bottom-0 left-0 whitespace-nowrap px-1 text-[10px] font-bold leading-4 text-black"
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
function SeenChips({ status }: { status: Seen }) {
  const chips: { label: string; tone: string }[] = [];
  if (status.horse === false) {
    chips.push({ label: 'Horse out of stall', tone: 'bg-surface-high text-on-surface' });
  } else if (status.posture) {
    chips.push({
      label: `${status.posture === 'lying_down' ? 'Lying down' : 'Standing'}${
        status.confidence !== null ? ` ${percent(status.confidence)}` : ''
      }`,
      tone: status.posture === 'lying_down' ? 'bg-danger text-white' : 'bg-ok text-black',
    });
  }
  if (status.doing === 'eating') chips.push({ label: 'Eating', tone: 'bg-gold text-black' });
  if (status.doing === 'drinking') chips.push({ label: 'Drinking', tone: 'bg-sky-400 text-black' });
  if (status.person) chips.push({ label: 'Person in stall', tone: 'bg-white text-black' });
  if (!chips.length) return null;
  return (
    <div className="pointer-events-none absolute left-2 top-2 flex flex-wrap gap-1">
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
