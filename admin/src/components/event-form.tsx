'use client';

import { FormEvent, useState } from 'react';
import { useApiMutation } from '@/lib/queries';
import type { EventKind } from '@/lib/types';
import { Button, ErrorText, Field, Input, Modal, Select } from './ui';

const KINDS: { value: EventKind; label: string }[] = [
  { value: 'care', label: 'Care visit' },
  { value: 'drink', label: 'Drink' },
  { value: 'feed', label: 'Feed' },
  { value: 'activity', label: 'Activity' },
  { value: 'posture', label: 'Posture' },
  { value: 'away', label: 'Out of the stall' },
];

/** "HH:mm" today, as an ISO instant. */
function todayAt(clock: string): string {
  const [hours, minutes] = clock.split(':').map(Number);
  const at = new Date();
  at.setHours(hours, minutes, 0, 0);
  return at.toISOString();
}

function nowClock(offsetMinutes = 0): string {
  const at = new Date(Date.now() + offsetMinutes * 60_000);
  return `${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}`;
}

/**
 * Records something the cameras missed, or corrects what they saw, for
 * today. It lands on the owner's dashboard as it is saved.
 */
export function EventFormModal({ horseId, onClose }: { horseId: string; onClose: () => void }) {
  const [kind, setKind] = useState<EventKind>('care');
  const [start, setStart] = useState(nowClock(-15));
  const [end, setEnd] = useState(nowClock());
  const [fields, setFields] = useState<Record<string, string>>({
    task: '',
    note: '',
    name: '',
    litres: '',
    kilograms: '',
    place: 'paddock',
    posture: 'standing',
  });
  const set = (key: string, value: string) => setFields((f) => ({ ...f, [key]: value }));

  const record = useApiMutation<void>(
    () => {
      const data: Record<string, unknown> = {
        care: { task: fields.task, note: fields.note },
        drink: { litres: Number(fields.litres) },
        feed: { name: fields.name, kilograms: Number(fields.kilograms) },
        activity: { name: fields.name, place: fields.place },
        posture: { posture: fields.posture },
        away: {},
      }[kind];
      return {
        path: `/admin/horses/${horseId}/events`,
        method: 'POST',
        body: {
          kind,
          startedAt: todayAt(start),
          // A posture lasts until the next one.
          endedAt: kind === 'posture' ? undefined : todayAt(end),
          data,
        },
      };
    },
    [['horse', horseId]],
  );

  function submit(event: FormEvent) {
    event.preventDefault();
    record.mutate(undefined, { onSuccess: onClose });
  }

  return (
    <Modal title="Record an event" onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field label="What">
          <Select value={kind} onChange={(e) => setKind(e.target.value as EventKind)}>
            {KINDS.map((k) => (
              <option key={k.value} value={k.value}>
                {k.label}
              </option>
            ))}
          </Select>
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="From (today)">
            <Input type="time" required value={start} onChange={(e) => setStart(e.target.value)} />
          </Field>
          {kind !== 'posture' && (
            <Field label="Until">
              <Input type="time" required value={end} onChange={(e) => setEnd(e.target.value)} />
            </Field>
          )}
        </div>
        {kind === 'care' && (
          <>
            <Field label="Task">
              <Input required value={fields.task} onChange={(e) => set('task', e.target.value)} />
            </Field>
            <Field label="Note">
              <Input value={fields.note} onChange={(e) => set('note', e.target.value)} />
            </Field>
          </>
        )}
        {kind === 'drink' && (
          <Field label="Litres">
            <Input
              type="number"
              step={0.1}
              min={0.1}
              required
              value={fields.litres}
              onChange={(e) => set('litres', e.target.value)}
            />
          </Field>
        )}
        {kind === 'feed' && (
          <div className="grid grid-cols-2 gap-4">
            <Field label="Feed">
              <Input required value={fields.name} onChange={(e) => set('name', e.target.value)} />
            </Field>
            <Field label="Kilograms">
              <Input
                type="number"
                step={0.1}
                min={0.1}
                required
                value={fields.kilograms}
                onChange={(e) => set('kilograms', e.target.value)}
              />
            </Field>
          </div>
        )}
        {kind === 'activity' && (
          <div className="grid grid-cols-2 gap-4">
            <Field label="Name">
              <Input value={fields.name} onChange={(e) => set('name', e.target.value)} />
            </Field>
            <Field label="Where">
              <Select value={fields.place} onChange={(e) => set('place', e.target.value)}>
                <option value="paddock">Paddock</option>
                <option value="stall">Stall</option>
              </Select>
            </Field>
          </div>
        )}
        {kind === 'posture' && (
          <Field label="Posture">
            <Select value={fields.posture} onChange={(e) => set('posture', e.target.value)}>
              <option value="standing">Standing</option>
              <option value="lying_down">Lying down</option>
              <option value="rolling">Rolling</option>
            </Select>
          </Field>
        )}
        <ErrorText error={record.error} />
        <div className="flex justify-end gap-2">
          <Button type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" busy={record.isPending}>
            Record
          </Button>
        </div>
      </form>
    </Modal>
  );
}
