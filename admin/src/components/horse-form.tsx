'use client';

import { FormEvent, useState } from 'react';
import { useApiMutation, useStalls, useUsers, useVitals } from '@/lib/queries';
import {
  COAT_PRESETS,
  VITAL_LABELS,
  VITAL_NAMES,
  type CoatPreset,
  type GoalNote,
  type Horse,
  type VitalName,
} from '@/lib/types';
import { NoteEditor } from './note-editor';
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

/** A horse's own goal as the form holds it: empty for none. */
const goal = (value: number | null | undefined) => (value === null || value === undefined ? '' : String(value));

/** One vital's goal for this horse; empty, it shows the stable's and follows it. */
function GoalField({
  label,
  stable,
  value,
  onChange,
  min,
  max,
  step,
}: {
  label: string;
  stable: number | undefined;
  value: string;
  onChange: (value: string) => void;
  min: number;
  max: number;
  step: number;
}) {
  return (
    <Field label={label} hint={value === '' ? 'The stable\'s goal' : 'This horse\'s own goal'}>
      <div className="flex gap-2">
        <Input
          type="number"
          min={min}
          max={max}
          step={step}
          placeholder={stable === undefined ? 'Stable goal' : `Stable: ${stable}`}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
        {value !== '' && (
          <Button type="button" variant="ghost" onClick={() => onChange('')}>
            Use stable
          </Button>
        )}
      </div>
    </Field>
  );
}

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
  const vitals = useVitals();
  /** The stable's goal for [vital], shown in an empty override box. */
  const stableGoal = (vital: VitalName) => vitals.data?.find((v) => v.vital === vital)?.target;
  const [form, setForm] = useState({
    name: horse?.name ?? '',
    breed: horse?.breed ?? '',
    birthYear: horse?.birthYear ?? THIS_YEAR - 6,
    heightHands: horse?.heightHands ?? 15.2,
    discipline: horse?.discipline ?? '',
    coat: horse?.coat ?? '',
    coatPreset: horse?.coatPreset ?? ('bay' as CoatPreset),
    lineage: horse?.lineage ?? '',
    groomName: horse?.groomName ?? '',
    dailyWaterTargetL: horse?.targets.waterLitres ?? 38.5,
    dailyFeedKg: horse?.targets.feedKg ?? 9.5,
    // Each vital's own goal; empty follows the stable's (the Vitals page).
    drinkingGoalMinutes: goal(horse?.goals.drinkingMinutes),
    eatingGoalHours: goal(horse?.goals.eatingHours),
    dailyActiveGoalH: goal(horse?.goals.activeHours),
    dailyCareScheduled: goal(horse?.goals.careVisits),
    // The horse's own "why" words for each vital; English empty: the stable's.
    goalNotes: Object.fromEntries(
      VITAL_NAMES.map((vital) => [vital, horse?.goalNotes[vital] ?? { en: '', ar: '', he: '' }]),
    ) as Record<VitalName, GoalNote>,
    ownerId: horse?.owner?.id ?? defaultOwnerId ?? '',
    stallId: horse?.stall?.id ?? '',
  });
  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) =>
    setForm((current) => ({ ...current, [key]: value }));

  const save = useApiMutation<void>(
    () => {
      const own = (value: string) => (value.trim() === '' ? null : Number(value));
      const body = {
        ...form,
        drinkingGoalMinutes: own(form.drinkingGoalMinutes),
        eatingGoalHours: own(form.eatingGoalHours),
        dailyActiveGoalH: own(form.dailyActiveGoalH),
        dailyCareScheduled: own(form.dailyCareScheduled),
        goalNotes: Object.fromEntries(
          VITAL_NAMES.map((vital) => {
            const note = form.goalNotes[vital];
            return [vital, note.en.trim() ? note : null];
          }),
        ),
        ownerId: form.ownerId || null,
        stallId: form.stallId || null,
      };
      return horse
        ? { path: `/admin/horses/${horse.id}`, method: 'PATCH', body }
        : { path: '/admin/horses', method: 'POST', body };
    },
    [['horses'], ['users'], ['stalls'], ['horse']],
  );

  // A stall is offered if it is empty, or this horse's own.
  const freeStalls = stalls.data?.filter((s) => !s.horse || s.horse.id === horse?.id) ?? [];
  const members = users.data?.filter((u) => u.isActive || u.id === form.ownerId) ?? [];

  function submit(event: FormEvent) {
    event.preventDefault();
    save.mutate(undefined, { onSuccess: onClose });
  }

  const number = (value: string) => (value === '' ? 0 : Number(value));
  const ownWords = VITAL_NAMES.filter((vital) => form.goalNotes[vital].en.trim()).length;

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

        {/* Water and feed are measured by time, so the old litre and
            kilogram targets are no longer asked for. */}
        <fieldset className="grid gap-4 rounded-xl border border-surface-high p-4 sm:grid-cols-2">
          <legend className="px-1 text-xs font-semibold uppercase tracking-wider text-muted">
            Daily goals
          </legend>
          <p className="text-xs text-outline sm:col-span-2">
            Leave a goal empty to follow the stable&apos;s, set on the Vitals page.
          </p>
          <GoalField
            label="Drinking (min)"
            stable={stableGoal('hydration')}
            min={1}
            max={120}
            step={0.5}
            value={form.drinkingGoalMinutes}
            onChange={(value) => set('drinkingGoalMinutes', value)}
          />
          <GoalField
            label="Eating (h)"
            stable={stableGoal('nutrition')}
            min={0.5}
            max={24}
            step={0.5}
            value={form.eatingGoalHours}
            onChange={(value) => set('eatingGoalHours', value)}
          />
          <GoalField
            label="Out of the stall (h)"
            stable={stableGoal('activity')}
            min={0}
            max={24}
            step={0.5}
            value={form.dailyActiveGoalH}
            onChange={(value) => set('dailyActiveGoalH', value)}
          />
          <GoalField
            label="Care visits"
            stable={stableGoal('care')}
            min={0}
            max={50}
            step={1}
            value={form.dailyCareScheduled}
            onChange={(value) => set('dailyCareScheduled', value)}
          />
          <Field label="Groom">
            <Input value={form.groomName} onChange={(e) => set('groomName', e.target.value)} />
          </Field>
        </fieldset>

        <details className="rounded-xl border border-surface-high p-4">
          <summary className="cursor-pointer text-xs font-semibold uppercase tracking-wider text-muted">
            This horse&apos;s own &quot;why this goal?&quot; words
            {ownWords > 0 ? ` (${ownWords} set)` : ''}
          </summary>
          <p className="mt-3 text-xs text-outline">
            In place of the stable&apos;s words from the Vitals page, for this horse only. Write
            {' {goal} '}where the number goes. Leave English empty to use the stable&apos;s.
          </p>
          <div className="mt-3 flex flex-col gap-4">
            {VITAL_NAMES.map((vital) => (
              <NoteEditor
                key={vital}
                title={VITAL_LABELS[vital].title}
                hint={
                  form.goalNotes[vital].en.trim()
                    ? 'This horse\'s own words.'
                    : 'Empty: the stable\'s words.'
                }
                note={form.goalNotes[vital]}
                onChange={(next) => set('goalNotes', { ...form.goalNotes, [vital]: next })}
              />
            ))}
          </div>
        </details>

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
