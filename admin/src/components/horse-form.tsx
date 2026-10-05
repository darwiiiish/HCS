'use client';

import { FormEvent, useState } from 'react';
import { useApiMutation, useStalls, useUsers } from '@/lib/queries';
import {
  COAT_PRESETS,
  HORSE_STATUSES,
  type CoatPreset,
  type Horse,
  type HorseStatus,
} from '@/lib/types';
import { Button, cx, ErrorText, Field, Input, Modal, Select } from './ui';

/** The 3D model's coats, as the stall camera shows each. */
export function CoatPicker({
  value,
  onChange,
}: {
  value: CoatPreset;
  onChange: (coat: CoatPreset) => void;
}) {
  return (
    <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
      {COAT_PRESETS.map((coat) => (
        <button
          type="button"
          key={coat.value}
          onClick={() => onChange(coat.value)}
          aria-pressed={value === coat.value}
          className={cx(
            'overflow-hidden rounded-xl border-2 text-xs font-semibold transition',
            value === coat.value ? 'border-gold' : 'border-transparent opacity-70 hover:opacity-100',
          )}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`/coats/${coat.value}.jpg`}
            alt=""
            className="aspect-[4/3] w-full object-cover object-[50%_35%]"
          />
          <span className="block bg-surface py-1">{coat.label}</span>
        </button>
      ))}
    </div>
  );
}

const THIS_YEAR = new Date().getFullYear();

/** Adds a horse, or edits one: details, coat, owner, stall and targets. */
export function HorseFormModal({
  horse,
  defaultOwnerId,
  onClose,
}: {
  horse?: Horse;
  defaultOwnerId?: string;
  onClose: () => void;
}) {
  const users = useUsers();
  const stalls = useStalls();
  const [form, setForm] = useState({
    name: horse?.name ?? '',
    breed: horse?.breed ?? '',
    birthYear: horse?.birthYear ?? THIS_YEAR - 6,
    heightHands: horse?.heightHands ?? 15.2,
    discipline: horse?.discipline ?? '',
    coat: horse?.coat ?? '',
    coatPreset: horse?.coatPreset ?? ('bay' as CoatPreset),
    lineage: horse?.lineage ?? '',
    status: horse?.status ?? ('stabled' as HorseStatus),
    groomName: horse?.groomName ?? '',
    dailyWaterTargetL: horse?.targets.waterLitres ?? 38.5,
    dailyFeedKg: horse?.targets.feedKg ?? 9.5,
    dailyActiveGoalH: horse?.targets.activeHours ?? 4,
    dailyCareScheduled: horse?.targets.careVisits ?? 5,
    ownerId: horse?.owner?.id ?? defaultOwnerId ?? '',
    stallId: horse?.stall?.id ?? '',
  });
  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) =>
    setForm((current) => ({ ...current, [key]: value }));

  const save = useApiMutation<void>(
    () => {
      const body = { ...form, ownerId: form.ownerId || null, stallId: form.stallId || null };
      return horse
        ? { path: `/admin/horses/${horse.id}`, method: 'PATCH', body }
        : { path: '/admin/horses', method: 'POST', body };
    },
    [['horses'], ['users'], ['stalls']],
  );

  // A stall is offered if it is empty, or this horse's own.
  const freeStalls = stalls.data?.filter((s) => !s.horse || s.horse.id === horse?.id) ?? [];
  const members = users.data?.filter((u) => u.isActive || u.id === form.ownerId) ?? [];

  function submit(event: FormEvent) {
    event.preventDefault();
    save.mutate(undefined, { onSuccess: onClose });
  }

  const number = (value: string) => (value === '' ? 0 : Number(value));

  return (
    <Modal title={horse ? `Edit ${horse.name}` : 'New horse'} onClose={onClose} wide>
      <form onSubmit={submit} className="flex flex-col gap-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name">
            <Input required value={form.name} onChange={(e) => set('name', e.target.value)} />
          </Field>
          <Field label="Breed">
            <Input required value={form.breed} onChange={(e) => set('breed', e.target.value)} />
          </Field>
          <Field label="Year of birth">
            <Input
              type="number"
              required
              min={1950}
              max={THIS_YEAR}
              value={form.birthYear}
              onChange={(e) => set('birthYear', number(e.target.value))}
            />
          </Field>
          <Field label="Height (hands)">
            <Input
              type="number"
              required
              step={0.1}
              min={8}
              max={20}
              value={form.heightHands}
              onChange={(e) => set('heightHands', number(e.target.value))}
            />
          </Field>
          <Field label="Discipline">
            <Input value={form.discipline} onChange={(e) => set('discipline', e.target.value)} />
          </Field>
          <Field label="Lineage">
            <Input value={form.lineage} onChange={(e) => set('lineage', e.target.value)} />
          </Field>
          <Field label="Coat (as described)" hint="e.g. Dapple grey, Raven black">
            <Input required value={form.coat} onChange={(e) => set('coat', e.target.value)} />
          </Field>
          <Field label="Status">
            <Select
              value={form.status}
              onChange={(e) => set('status', e.target.value as HorseStatus)}
            >
              {HORSE_STATUSES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <Field label="Look in the app's 3D stable">
          <CoatPicker value={form.coatPreset} onChange={(coat) => set('coatPreset', coat)} />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Owner" hint="A horse has one owner; choosing another moves it.">
            <Select value={form.ownerId} onChange={(e) => set('ownerId', e.target.value)}>
              <option value="">— Unassigned —</option>
              {members.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.fullName} ({u.email})
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Stall" hint="Only empty stalls are offered.">
            <Select value={form.stallId} onChange={(e) => set('stallId', e.target.value)}>
              <option value="">— No stall —</option>
              {freeStalls.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code}
                  {s.label ? ` · ${s.label}` : ''}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <fieldset className="grid gap-4 rounded-xl border border-surface-high p-4 sm:grid-cols-5">
          <legend className="px-1 text-xs font-semibold uppercase tracking-wider text-muted">
            Daily targets
          </legend>
          <Field label="Water (L)">
            <Input
              type="number"
              step={0.5}
              min={0}
              value={form.dailyWaterTargetL}
              onChange={(e) => set('dailyWaterTargetL', number(e.target.value))}
            />
          </Field>
          <Field label="Feed (kg)">
            <Input
              type="number"
              step={0.1}
              min={0}
              value={form.dailyFeedKg}
              onChange={(e) => set('dailyFeedKg', number(e.target.value))}
            />
          </Field>
          <Field label="Active (h)">
            <Input
              type="number"
              step={0.5}
              min={0}
              max={24}
              value={form.dailyActiveGoalH}
              onChange={(e) => set('dailyActiveGoalH', number(e.target.value))}
            />
          </Field>
          <Field label="Care visits">
            <Input
              type="number"
              min={0}
              max={50}
              value={form.dailyCareScheduled}
              onChange={(e) => set('dailyCareScheduled', number(e.target.value))}
            />
          </Field>
          <Field label="Groom">
            <Input value={form.groomName} onChange={(e) => set('groomName', e.target.value)} />
          </Field>
        </fieldset>

        <ErrorText error={save.error} />
        <div className="flex justify-end gap-2">
          <Button type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" busy={save.isPending}>
            {horse ? 'Save' : 'Add horse'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
