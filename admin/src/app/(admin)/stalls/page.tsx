'use client';

import Link from 'next/link';
import { FormEvent, useState } from 'react';
import { LivePlayerModal } from '@/components/live-player';
import { VlmCheckModal } from '@/components/vlm-check';
import { ZoneEditorModal } from '@/components/zone-editor';
import {
  Badge,
  Button,
  Card,
  dateTime,
  Empty,
  percent,
  ErrorText,
  Field,
  Input,
  Loading,
  Modal,
  PageHeader,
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

  return (
    <>
      <PageHeader
        title="Stalls & cameras"
        subtitle="The club's stalls, the horse in each, and their cameras: the live feed the horse's owner watches in the app, and the key for the YOLO pipeline that watches it."
        actions={
          <Button variant="primary" onClick={() => setEditing('new')}>
            New stall
          </Button>
        }
      />
      <ErrorText
        error={stalls.error ?? remove.error ?? removeCamera.error ?? issueKey.error ?? revokeKey.error}
      />
      {stalls.isPending ? (
        <Loading />
      ) : stalls.data?.length ? (
        <div className="grid gap-4 xl:grid-cols-2">
          {stalls.data.map((stall) => (
            <Card key={stall.id}>
              <div className="mb-3 flex items-start justify-between gap-2">
                <div>
                  <p className="font-serif text-2xl">{stall.code}</p>
                  {stall.label && <p className="text-sm text-muted">{stall.label}</p>}
                </div>
                <div className="flex">
                  <Button variant="ghost" onClick={() => setEditing(stall)}>
                    Edit
                  </Button>
                  <Button
                    variant="ghost"
                    disabled={!!stall.horse}
                    title={stall.horse ? 'Move the horse out first' : undefined}
                    onClick={() =>
                      confirm(`Delete stall ${stall.code}?`) && remove.mutate(stall.id)
                    }
                  >
                    Delete
                  </Button>
                </div>
              </div>
              <p className="mb-4 text-sm">
                {stall.horse ? (
                  <>
                    <Link href={`/horses/${stall.horse.id}`} className="font-semibold hover:text-gold">
                      {stall.horse.name}
                    </Link>
                    <span className="text-muted">
                      {' · '}
                      {stall.horse.owner
                        ? `${stall.horse.owner.fullName} watches its cameras`
                        : 'no owner to watch its cameras'}
                    </span>
                  </>
                ) : (
                  <Badge>Empty</Badge>
                )}
              </p>

              <div className="space-y-3">
                {stall.cameras.map((cam) => {
                  const quiet =
                    !cam.lastSeenAt ||
                    Date.now() - new Date(cam.lastSeenAt).getTime() > QUIET_AFTER_MS;
                  return (
                    <div key={cam.id} className="rounded-xl border border-surface-high p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-semibold">{cam.name}</p>
                        <div className="flex flex-wrap">
                          <Button
                            variant="ghost"
                            disabled={!cam.streamUrl}
                            onClick={() => setWatching(cam)}
                          >
                            Watch live
                          </Button>
                          <Button
                            variant="ghost"
                            disabled={!cam.streamUrl}
                            onClick={() => setZoning(cam)}
                          >
                            Feed &amp; water areas{cam.zones?.length ? ` (${cam.zones.length})` : ''}
                          </Button>
                          <Button
                            variant="ghost"
                            disabled={!cam.streamUrl}
                            title="Test a vision-language model on this camera's picture"
                            onClick={() => setAsking(cam)}
                          >
                            Ask VLM
                          </Button>
                          <Button variant="ghost" onClick={() => setCamera({ stall, camera: cam })}>
                            Edit
                          </Button>
                          <Button
                            variant="ghost"
                            onClick={() =>
                              confirm(`Remove camera ${cam.name}?`) && removeCamera.mutate(cam.id)
                            }
                          >
                            Remove
                          </Button>
                        </div>
                      </div>
                      <p className="mt-1 break-all font-mono text-xs text-muted">
                        {cam.streamUrl ? maskPassword(cam.streamUrl) : 'No stream address yet'}
                      </p>
                      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-surface-high pt-3 text-xs">
                        <span className="font-semibold uppercase tracking-wider text-muted">
                          YOLO key
                        </span>
                        {cam.keyPrefix ? (
                          <>
                            <span className="font-mono text-muted">{cam.keyPrefix}…</span>
                            {quiet ? (
                              <Badge>Quiet</Badge>
                            ) : (
                              <Badge tone="ok">Reporting</Badge>
                            )}
                            <span className="text-outline">last heard {dateTime(cam.lastSeenAt)}</span>
                            {!quiet && cam.visionStatus && (
                              <span className="basis-full text-on-surface">
                                <span className="font-semibold uppercase tracking-wider text-muted">
                                  Sees{' '}
                                </span>
                                {seen(cam.visionStatus)}
                              </span>
                            )}
                          </>
                        ) : (
                          <span className="text-outline">none</span>
                        )}
                        <span className="ml-auto flex">
                          <Button
                            variant="ghost"
                            busy={issueKey.isPending && issueKey.variables?.id === cam.id}
                            onClick={() => {
                              if (
                                cam.keyPrefix &&
                                !confirm('Replace the key? The pipeline using the old one stops working.')
                              ) {
                                return;
                              }
                              issueKey.mutate(cam, {
                                onSuccess: (r) => setNewKey({ camera: cam.name, key: r.apiKey }),
                              });
                            }}
                          >
                            {cam.keyPrefix ? 'New key' : 'Create key'}
                          </Button>
                          {cam.keyPrefix && (
                            <Button
                              variant="ghost"
                              onClick={() =>
                                confirm('Revoke this key?') && revokeKey.mutate(cam.id)
                              }
                            >
                              Revoke
                            </Button>
                          )}
                        </span>
                      </div>
                    </div>
                  );
                })}
                {!stall.cameras.length && <p className="text-sm text-outline">No cameras yet.</p>}
              </div>
              <Button className="mt-4" onClick={() => setCamera({ stall })}>
                Add camera
              </Button>
            </Card>
          ))}
        </div>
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
        <Modal title={`YOLO key for ${newKey.camera}`} onClose={() => setNewKey(null)}>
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
