'use client';

import { FormEvent, useState } from 'react';
import {
  Badge,
  Button,
  Card,
  dateTime,
  Empty,
  ErrorText,
  Field,
  Input,
  Loading,
  Modal,
  PageHeader,
  Select,
  Table,
} from '@/components/ui';
import { API_URL } from '@/lib/api';
import { useApiMutation, useStalls, useVisionSources } from '@/lib/queries';
import type { VisionSource } from '@/lib/types';

/** A pipeline not heard from in this long is shown as down. */
const SILENT_AFTER_MS = 5 * 60 * 1000;

export default function VisionPage() {
  const sources = useVisionSources();
  const stalls = useStalls();
  const [creating, setCreating] = useState(false);
  const [newKey, setNewKey] = useState<string | null>(null);
  const toggle = useApiMutation<VisionSource>(
    (source) => ({
      path: `/admin/vision-sources/${source.id}`,
      method: 'PATCH',
      body: { isActive: !source.isActive },
    }),
    [['vision-sources']],
  );
  const remove = useApiMutation<string>(
    (id) => ({ path: `/admin/vision-sources/${id}`, method: 'DELETE' }),
    [['vision-sources']],
  );

  const cameras = new Map(
    stalls.data?.flatMap((s) => s.cameras.map((c) => [c.id, `${s.code} · ${c.name}`] as const)),
  );

  return (
    <>
      <PageHeader
        title="Vision sources"
        subtitle="API keys for the YOLO pipelines that post what the stall cameras see."
        actions={
          <Button variant="primary" onClick={() => setCreating(true)}>
            New key
          </Button>
        }
      />
      <Card className="mb-6 text-sm text-muted">
        Pipelines post detections to <code className="text-gold">{API_URL}/ingest/events</code> with
        the key in an <code className="text-gold">x-api-key</code> header. The contract is at{' '}
        <a href={`${API_URL}/docs`} target="_blank" rel="noreferrer" className="text-gold underline">
          {API_URL}/docs
        </a>
        .
      </Card>
      <ErrorText error={sources.error ?? toggle.error ?? remove.error} />
      {sources.isPending ? (
        <Loading />
      ) : sources.data?.length ? (
        <Table head={['Name', 'Key', 'Camera', 'Last heard from', 'State', '']}>
          {sources.data.map((source) => {
            const silent =
              !source.lastSeenAt ||
              Date.now() - new Date(source.lastSeenAt).getTime() > SILENT_AFTER_MS;
            return (
              <tr key={source.id}>
                <td className="px-4 py-3 font-semibold">{source.name}</td>
                <td className="px-4 py-3 font-mono text-xs text-muted">{source.keyPrefix}…</td>
                <td className="px-4 py-3">
                  {source.cameraId ? (cameras.get(source.cameraId) ?? 'unknown') : 'Any (by stall code)'}
                </td>
                <td className="px-4 py-3">{dateTime(source.lastSeenAt)}</td>
                <td className="px-4 py-3">
                  {!source.isActive ? (
                    <Badge tone="danger">Revoked</Badge>
                  ) : silent ? (
                    <Badge>Quiet</Badge>
                  ) : (
                    <Badge tone="ok">Reporting</Badge>
                  )}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-right">
                  <Button variant="ghost" onClick={() => toggle.mutate(source)}>
                    {source.isActive ? 'Revoke' : 'Restore'}
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() =>
                      confirm(`Delete key ${source.name}?`) && remove.mutate(source.id)
                    }
                  >
                    Delete
                  </Button>
                </td>
              </tr>
            );
          })}
        </Table>
      ) : (
        <Empty>No keys yet. Create one for each YOLO pipeline.</Empty>
      )}
      {creating && (
        <CreateKeyModal
          cameras={[...cameras.entries()]}
          onClose={() => setCreating(false)}
          onCreated={setNewKey}
        />
      )}
      {newKey && (
        <Modal title="Copy the key now" onClose={() => setNewKey(null)}>
          <p className="mb-4 text-sm text-muted">
            This is the only time it is shown. Put it in the pipeline&apos;s configuration.
          </p>
          <Input readOnly value={newKey} onFocus={(e) => e.currentTarget.select()} className="font-mono" />
          <div className="mt-4 flex justify-end gap-2">
            <Button onClick={() => navigator.clipboard.writeText(newKey)}>Copy</Button>
            <Button variant="primary" onClick={() => setNewKey(null)}>
              Done
            </Button>
          </div>
        </Modal>
      )}
    </>
  );
}

function CreateKeyModal({
  cameras,
  onClose,
  onCreated,
}: {
  cameras: [string, string][];
  onClose: () => void;
  onCreated: (key: string) => void;
}) {
  const [name, setName] = useState('');
  const [cameraId, setCameraId] = useState('');
  const create = useApiMutation<void, { apiKey: string }>(
    () => ({
      path: '/admin/vision-sources',
      method: 'POST',
      body: { name, cameraId: cameraId || null },
    }),
    [['vision-sources']],
  );
  function submit(event: FormEvent) {
    event.preventDefault();
    create.mutate(undefined, {
      onSuccess: (source) => {
        onCreated(source.apiKey);
        onClose();
      },
    });
  }
  return (
    <Modal title="New vision key" onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field label="Name">
          <Input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Barn A YOLO" />
        </Field>
        <Field
          label="Camera"
          hint="A pipeline watching one camera can leave stall and camera out of what it posts."
        >
          <Select value={cameraId} onChange={(e) => setCameraId(e.target.value)}>
            <option value="">Several cameras (names them in each detection)</option>
            {cameras.map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </Select>
        </Field>
        <ErrorText error={create.error} />
        <div className="flex justify-end gap-2">
          <Button type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" busy={create.isPending}>
            Create key
          </Button>
        </div>
      </form>
    </Modal>
  );
}
