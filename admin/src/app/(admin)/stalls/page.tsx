'use client';

import Link from 'next/link';
import { FormEvent, useState } from 'react';
import { LivePlayerModal } from '@/components/live-player';
import { VlmCheckModal } from '@/components/vlm-check';
import { ZoneEditorModal } from '@/components/zone-editor';
import { Icon } from '@/components/icons';
import {
  ago,
  Badge,
  Button,
  dateTime,
  Empty,
  percent,
  ErrorText,
  Field,
  Input,
  Loading,
  Menu,
  Modal,
  PageHeader,
  Panel,
} from '@/components/ui';
import { API_URL } from '@/lib/api';
import { useApiMutation, useStalls } from '@/lib/queries';
import type { Camera, Stall, VisionStatus } from '@/lib/types';

/** A YOLO pipeline not heard from in this long is shown as quiet. */
const QUIET_AFTER_MS = 5 * 60 * 1000;

/** What a reporting pipeline says its camera sees, e.g. "Standing 91% · person in stall". */
function seen(status: VisionStatus): string {
  const posture =
    status.horse === false
      ? 'Horse out of the stall'
      : status.posture
        ? `${status.posture === 'lying_down' ? 'Lying down' : 'Standing'}${
            status.confidence !== null ? ` ${percent(status.confidence)}` : ''
          }`
        : 'No horse seen';
  return status.person ? `${posture} · person in stall` : posture;
}

/** rtsp://user:secret@host → rtsp://user:•••@host, for showing on screen. */
function maskPassword(url: string): string {
  return url.replace(/^(rtsps?:\/\/[^:@/]+:)[^@]*@/i, '$1•••@');
}

export default function StallsPage() {
  const stalls = useStalls();
  const [editing, setEditing] = useState<Stall | 'new' | null>(null);
  const [camera, setCamera] = useState<{ stall: Stall; camera?: Camera } | null>(null);
  const [watching, setWatching] = useState<Camera | null>(null);
  const [zoning, setZoning] = useState<Camera | null>(null);
  const [asking, setAsking] = useState<Camera | null>(null);
  const [newKey, setNewKey] = useState<{ camera: string; key: string } | null>(null);

  const remove = useApiMutation<string>((id) => ({ path: `/admin/stalls/${id}`, method: 'DELETE' }), [
    ['stalls'],
  ]);
  const removeCamera = useApiMutation<string>(
    (id) => ({ path: `/admin/cameras/${id}`, method: 'DELETE' }),
    [['stalls'], ['horses']],
  );
  const issueKey = useApiMutation<Camera, { apiKey: string }>(
    (cam) => ({ path: `/admin/cameras/${cam.id}/key`, method: 'POST' }),
    [['stalls']],
  );
  const revokeKey = useApiMutation<string>(
    (id) => ({ path: `/admin/cameras/${id}/key`, method: 'DELETE' }),
    [['stalls']],
  );

  const sorted = (stalls.data ?? [])
    .slice()
    .sort((x, y) => x.code.localeCompare(y.code, undefined, { numeric: true }));
  const cameraCount = sorted.reduce((n, st) => n + st.cameras.length, 0);

  function newKeyFor(cam: Camera) {
    if (cam.keyPrefix && !confirm('Replace the key? The pipeline using the old one stops working.')) {
      return;
    }
    issueKey.mutate(cam, { onSuccess: (r) => setNewKey({ camera: cam.name, key: r.apiKey }) });
  }

  return (
    <>
      <PageHeader
        title="Stalls & cameras"
        subtitle="The club's stalls, the horse in each, and their cameras: the live feed the owner watches in the app, and the key the AI pipeline watches it with."
        actions={
          <Button variant="primary" onClick={() => setEditing('new')}>
            <Icon name="plus" size={16} />
            New stall
          </Button>
        }
      />
      <ErrorText
        error={stalls.error ?? remove.error ?? removeCamera.error ?? issueKey.error ?? revokeKey.error}
      />
      {stalls.isPending ? (
        <Loading />
      ) : sorted.length ? (
        <Panel title="All stalls" meta={`${sorted.length} stalls · ${cameraCount} cameras`} flush>
          <div className="hidden grid-cols-[200px_minmax(0,1fr)] gap-5 border-b border-surface-high px-5 py-2.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-outline lg:grid">
            <span>Stall &amp; horse</span>
            <span className="grid grid-cols-[minmax(0,1.3fr)_minmax(0,1.1fr)_auto] gap-4 px-3">
              <span>Camera</span>
              <span>AI pipeline</span>
              <span className="w-[262px]" />
            </span>
          </div>
          <ul className="divide-y divide-surface-high">
            {sorted.map((stall) => (
              <li
                key={stall.id}
                className="grid gap-x-5 gap-y-3 px-5 py-4 lg:grid-cols-[200px_minmax(0,1fr)]"
              >
                <div className="flex items-start justify-between gap-3 lg:flex-col lg:justify-start">
                  <div className="min-w-0">
                    <p className="flex items-baseline gap-2">
                      <span className="font-mono text-base font-medium">{stall.code}</span>
                      {stall.label && (
                        <span className="truncate text-xs text-outline">{stall.label}</span>
                      )}
                    </p>
                    {stall.horse ? (
                      <p className="mt-1">
                        <Link
                          href={`/horses/${stall.horse.id}`}
                          className="font-serif text-[15px] hover:text-gold"
                        >
                          {stall.horse.name}
                        </Link>
                        <span className="block text-xs text-outline">
                          {stall.horse.owner
                            ? `${stall.horse.owner.fullName} watches`
                            : 'No owner to watch'}
                        </span>
                      </p>
                    ) : (
                      <p className="mt-1 text-sm text-outline">Empty stall</p>
                    )}
                  </div>
                  <div className="flex items-center gap-1 lg:-ml-2.5">
                    <Button size="sm" variant="ghost" onClick={() => setCamera({ stall })}>
                      <Icon name="plus" size={13} />
                      Camera
                    </Button>
                    <Menu
                      label={`Stall ${stall.code} actions`}
                      items={[
                        { label: 'Edit stall', onClick: () => setEditing(stall) },
                        {
                          label: stall.horse ? 'Delete (move the horse out first)' : 'Delete stall',
                          danger: true,
                          disabled: !!stall.horse,
                          onClick: () =>
                            confirm(`Delete stall ${stall.code}?`) && remove.mutate(stall.id),
                        },
                      ]}
                    />
                  </div>
                </div>

                <div className="flex min-w-0 flex-col gap-2">
                  {stall.cameras.map((cam) => {
                    const quiet =
                      !cam.lastSeenAt ||
                      Date.now() - new Date(cam.lastSeenAt).getTime() > QUIET_AFTER_MS;
                    const url = cam.streamUrl ? maskPassword(cam.streamUrl) : null;
                    return (
                      <div
                        key={cam.id}
                        className="grid items-center gap-x-4 gap-y-2 rounded-[10px] border border-surface-high bg-surface-lowest/60 px-3 py-2.5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1.1fr)_auto]"
                      >
                        <div className="min-w-0">
                          <p className="flex items-center gap-2 text-sm font-semibold">
                            <Icon name="camera" size={15} className="shrink-0 text-outline" />
                            {cam.name}
                          </p>
                          <p
                            className="mt-0.5 truncate font-mono text-[11px] text-outline"
                            title={url ?? undefined}
                          >
                            {url ?? 'No stream address yet'}
                          </p>
                        </div>
                        <div className="min-w-0 text-xs">
                          {cam.keyPrefix ? (
                            <>
                              <p className="flex items-center gap-2">
                                {quiet ? (
                                  <Badge tone="danger">Quiet</Badge>
                                ) : (
                                  <Badge tone="ok">Reporting</Badge>
                                )}
                                <span
                                  className="font-mono text-outline"
                                  title={`Last heard ${dateTime(cam.lastSeenAt)}`}
                                >
                                  {ago(cam.lastSeenAt)}
                                </span>
                              </p>
                              <p className="mt-1 truncate text-muted">
                                {!quiet && cam.visionStatus ? (
                                  seen(cam.visionStatus)
                                ) : (
                                  <span className="font-mono text-outline">key {cam.keyPrefix}…</span>
                                )}
                              </p>
                            </>
                          ) : (
                            <Badge>No AI key</Badge>
                          )}
                        </div>
                        <div className="flex items-center gap-1 lg:justify-end">
                          <Button size="sm" disabled={!cam.streamUrl} onClick={() => setWatching(cam)}>
                            <Icon name="play" size={11} />
                            Live
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={!cam.streamUrl}
                            title="The feeder and waterer, drawn over the picture"
                            onClick={() => setZoning(cam)}
                          >
                            Zones{cam.zones?.length ? ` · ${cam.zones.length}` : ''}
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={!cam.streamUrl}
                            title="Test a vision-language model on this camera's picture"
                            onClick={() => setAsking(cam)}
                          >
                            Ask VLM
                          </Button>
                          <Menu
                            label={`${cam.name} actions`}
                            items={[
                              { label: 'Edit camera', onClick: () => setCamera({ stall, camera: cam }) },
                              {
                                label: cam.keyPrefix ? 'New AI key' : 'Create AI key',
                                disabled: issueKey.isPending,
                                onClick: () => newKeyFor(cam),
                              },
                              !!cam.keyPrefix && {
                                label: 'Revoke AI key',
                                danger: true,
                                onClick: () => confirm('Revoke this key?') && revokeKey.mutate(cam.id),
                              },
                              {
                                label: 'Remove camera',
                                danger: true,
                                onClick: () =>
                                  confirm(`Remove camera ${cam.name}?`) && removeCamera.mutate(cam.id),
                              },
                            ]}
                          />
                        </div>
                      </div>
                    );
                  })}
                  {!stall.cameras.length && (
                    <p className="rounded-[10px] border border-dashed border-outline-variant/70 px-3 py-3 text-[13px] text-outline">
                      No cameras yet.{' '}
                      <button
                        className="font-semibold text-gold hover:underline"
                        onClick={() => setCamera({ stall })}
                      >
                        Add one
                      </button>
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </Panel>
      ) : (
        <Empty>No stalls yet. Add the club&apos;s stalls, then their cameras and horses.</Empty>
      )}

      {editing && (
        <StallModal stall={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />
      )}
      {camera && (
        <CameraModal stall={camera.stall} camera={camera.camera} onClose={() => setCamera(null)} />
      )}
      {zoning && <ZoneEditorModal camera={zoning} onClose={() => setZoning(null)} />}
      {asking && <VlmCheckModal camera={asking} onClose={() => setAsking(null)} />}
      {watching && (
        <LivePlayerModal cameraId={watching.id} name={watching.name} onClose={() => setWatching(null)} />
      )}
      {newKey && (
        <Modal title={`AI key for ${newKey.camera}`} onClose={() => setNewKey(null)}>
          <p className="mb-4 text-sm text-muted">
            The vision pipeline picks this camera up by itself within a minute: nothing else to
            set up. Shown only now, for a pipeline run elsewhere, which sends it as{' '}
            <code className="text-gold">x-api-key</code> to{' '}
            <code className="text-gold">{API_URL}/ingest/events</code>.
          </p>
          <Input
            readOnly
            value={newKey.key}
            onFocus={(e) => e.currentTarget.select()}
            className="font-mono"
          />
          <div className="mt-4 flex justify-end gap-2">
            <Button onClick={() => navigator.clipboard.writeText(newKey.key)}>Copy</Button>
            <Button variant="primary" onClick={() => setNewKey(null)}>
              Done
            </Button>
          </div>
        </Modal>
      )}
    </>
  );
}

function StallModal({ stall, onClose }: { stall?: Stall; onClose: () => void }) {
  const [code, setCode] = useState(stall?.code ?? '');
  const [label, setLabel] = useState(stall?.label ?? '');
  const save = useApiMutation<void>(
    () =>
      stall
        ? { path: `/admin/stalls/${stall.id}`, method: 'PATCH', body: { code, label: label || null } }
        : { path: '/admin/stalls', method: 'POST', body: { code, label: label || undefined } },
    [['stalls'], ['horses']],
  );
  function submit(event: FormEvent) {
    event.preventDefault();
    save.mutate(undefined, { onSuccess: onClose });
  }
  return (
    <Modal title={stall ? `Stall ${stall.code}` : 'New stall'} onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field label="Code" hint='As painted on the door, e.g. "A-12". Shown in the app.'>
          <Input required value={code} onChange={(e) => setCode(e.target.value)} />
        </Field>
        <Field label="Label">
          <Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="North barn" />
        </Field>
        <ErrorText error={save.error} />
        <div className="flex justify-end gap-2">
          <Button type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" busy={save.isPending}>
            Save
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function CameraModal({
  stall,
  camera,
  onClose,
}: {
  stall: Stall;
  camera?: Camera;
  onClose: () => void;
}) {
  const [name, setName] = useState(camera?.name ?? `${stall.code} cam`);
  const [streamUrl, setStreamUrl] = useState(camera?.streamUrl ?? '');
  const save = useApiMutation<void>(
    () =>
      camera
        ? {
            path: `/admin/cameras/${camera.id}`,
            method: 'PATCH',
            body: { name, streamUrl: streamUrl.trim() || null },
          }
        : {
            path: '/admin/cameras',
            method: 'POST',
            body: { stallId: stall.id, name, streamUrl: streamUrl.trim() || undefined },
          },
    [['stalls'], ['horses']],
  );
  function submit(event: FormEvent) {
    event.preventDefault();
    save.mutate(undefined, { onSuccess: onClose });
  }
  return (
    <Modal title={camera ? `Camera ${camera.name}` : `New camera in ${stall.code}`} onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field label="Name" hint="Shown over the live feed in the app.">
          <Input required value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field
          label="Stream address"
          hint="RTSP, e.g. rtsp://user:password@192.168.1.20:554/stream1, or an HLS playlist (https://…/index.m3u8). The relay pulls it; members never see it."
        >
          <Input
            value={streamUrl}
            onChange={(e) => setStreamUrl(e.target.value)}
            placeholder="rtsp://"
            className="font-mono"
          />
        </Field>
        <ErrorText error={save.error} />
        <div className="flex justify-end gap-2">
          <Button type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" busy={save.isPending}>
            Save
          </Button>
        </div>
      </form>
    </Modal>
  );
}
