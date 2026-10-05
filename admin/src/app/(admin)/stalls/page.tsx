'use client';

import Link from 'next/link';
import { FormEvent, useState } from 'react';
import {
  Badge,
  Button,
  Card,
  Empty,
  ErrorText,
  Field,
  Input,
  Loading,
  Modal,
  PageHeader,
} from '@/components/ui';
import { useApiMutation, useStalls } from '@/lib/queries';
import type { Camera, Stall } from '@/lib/types';

export default function StallsPage() {
  const stalls = useStalls();
  const [editing, setEditing] = useState<Stall | 'new' | null>(null);
  const [camera, setCamera] = useState<{ stall: Stall; camera?: Camera } | null>(null);
  const remove = useApiMutation<string>((id) => ({ path: `/admin/stalls/${id}`, method: 'DELETE' }), [
    ['stalls'],
  ]);
  const removeCamera = useApiMutation<string>(
    (id) => ({ path: `/admin/cameras/${id}`, method: 'DELETE' }),
    [['stalls']],
  );

  return (
    <>
      <PageHeader
        title="Stalls & cameras"
        subtitle="The club's stalls, the horse in each, and the cameras the vision models watch."
        actions={
          <Button variant="primary" onClick={() => setEditing('new')}>
            New stall
          </Button>
        }
      />
      <ErrorText error={stalls.error ?? remove.error ?? removeCamera.error} />
      {stalls.isPending ? (
        <Loading />
      ) : stalls.data?.length ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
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
                      {' '}
                      · {stall.horse.owner?.fullName ?? 'no owner'}
                    </span>
                  </>
                ) : (
                  <Badge>Empty</Badge>
                )}
              </p>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">
                Cameras
              </p>
              <ul className="mb-3 space-y-1 text-sm">
                {stall.cameras.map((cam) => (
                  <li key={cam.id} className="flex items-center justify-between gap-2">
                    <span className="min-w-0">
                      {cam.name}
                      <span className="block truncate text-xs text-outline">
                        {cam.id}
                      </span>
                    </span>
                    <span className="flex shrink-0">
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
                    </span>
                  </li>
                ))}
                {!stall.cameras.length && <li className="text-outline">None yet</li>}
              </ul>
              <Button onClick={() => setCamera({ stall })}>Add camera</Button>
            </Card>
          ))}
        </div>
      ) : (
        <Empty>No stalls yet. Add the club&apos;s stalls, then put horses in them.</Empty>
      )}
      {editing && (
        <StallModal
          stall={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)}
        />
      )}
      {camera && (
        <CameraModal stall={camera.stall} camera={camera.camera} onClose={() => setCamera(null)} />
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
            body: { name, streamUrl: streamUrl || null },
          }
        : {
            path: '/admin/cameras',
            method: 'POST',
            body: { stallId: stall.id, name, streamUrl: streamUrl || undefined },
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
        <Field label="Name">
          <Input required value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Stream URL" hint="Optional: http(s), rtsp or rtmp.">
          <Input value={streamUrl} onChange={(e) => setStreamUrl(e.target.value)} />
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
