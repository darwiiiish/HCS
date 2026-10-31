'use client';

import { FormEvent, useEffect, useState } from 'react';
import {
  Button,
  Card,
  dateTime,
  ErrorText,
  Field,
  Input,
  Loading,
  PageHeader,
  Textarea,
} from '@/components/ui';
import { NoteEditor } from '@/components/note-editor';
import { useApiMutation, useVitals } from '@/lib/queries';
import { VITAL_LABELS, type GoalNote, type VitalSetting, type VitalSource } from '@/lib/types';

/** At most this many sources under one vital (the API's MAX_SOURCES). */
const MAX_SOURCES = 12;

const UNIT_LABELS = { minutes: 'minutes', hours: 'hours', visits: 'visits' } as const;

/**
 * The four vitals of every horse's dashboard: the goal each is measured
 * against for the whole stable (a horse may have its own, in its form), and
 * the research and guidance the app lists under it. Saving reaches every
 * open app at once.
 */
export default function VitalsPage() {
  const vitals = useVitals();
  return (
    <>
      <PageHeader
        title="Vitals"
        subtitle="The goal each of the four vitals is measured against, and the sources the app shows for it. Saving updates every member's app at once."
      />
      {vitals.isLoading && <Loading />}
      <ErrorText error={vitals.error} />
      <div className="grid gap-5 xl:grid-cols-2">
        {vitals.data?.map((vital) => <VitalCard key={vital.vital} vital={vital} />)}
      </div>
    </>
  );
}

const blankSource = (): VitalSource => ({ name: '', url: '', summary: { en: '', ar: '', he: '' } });

function VitalCard({ vital }: { vital: VitalSetting }) {
  const labels = VITAL_LABELS[vital.vital];
  const [target, setTarget] = useState(String(vital.target));
  const [why, setWhy] = useState<GoalNote>(vital.why);
  const [sources, setSources] = useState<VitalSource[]>(vital.sources);
  const [saved, setSaved] = useState(false);

  // Another admin saved it, or this one did: show what the API has.
  useEffect(() => {
    setTarget(String(vital.target));
    setWhy(vital.why);
    setSources(vital.sources);
  }, [vital]);

  const save = useApiMutation<void>(
    () => ({
      path: `/admin/vitals/${vital.vital}`,
      method: 'PUT',
      body: {
        target: Number(target),
        whyEn: why.en,
        whyAr: why.ar,
        whyHe: why.he,
        sources: sources.map((s) => ({
          name: s.name,
          url: s.url,
          summaryEn: s.summary.en,
          summaryAr: s.summary.ar,
          summaryHe: s.summary.he,
        })),
      },
    }),
    [['vitals'], ['horse']],
  );

  const change = (index: number, next: VitalSource) =>
    setSources((all) => all.map((s, i) => (i === index ? next : s)));
  const move = (index: number, by: number) =>
    setSources((all) => {
      const to = index + by;
      if (to < 0 || to >= all.length) return all;
      const copy = [...all];
      [copy[index], copy[to]] = [copy[to], copy[index]];
      return copy;
    });

  function submit(event: FormEvent) {
    event.preventDefault();
    setSaved(false);
    save.mutate(undefined, { onSuccess: () => setSaved(true) });
  }

  return (
    <Card>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-serif text-2xl text-gold">{labels.title}</h2>
          <span className="text-xs text-muted">
            {vital.updatedAt.startsWith('1970') ? 'Never changed' : `Last saved ${dateTime(vital.updatedAt)}`}
          </span>
        </div>

        <Field
          label={`${labels.goal} (${UNIT_LABELS[vital.unit]})`}
          hint={`For every horse without its own goal. ${vital.min} to ${vital.max}${
            vital.vital === 'activity' || vital.vital === 'care' ? '; 0 means no goal' : ''
          }.`}
        >
          <Input
            type="number"
            required
            min={vital.min}
            max={vital.max}
            step={vital.unit === 'visits' ? 1 : 0.5}
            value={target}
            onChange={(e) => {
              setTarget(e.target.value);
              setSaved(false);
            }}
            className="max-w-40"
          />
        </Field>

        <NoteEditor
          title="Why this goal? (every horse)"
          hint="Shown above the sources for every horse without its own words. Write {goal} where the number goes. Leave English empty to use the app's own words."
          note={why}
          onChange={(next) => {
            setWhy(next);
            setSaved(false);
          }}
        />

        <div className="flex flex-col gap-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted">
            Sources shown in the app ({sources.length})
          </span>
          {sources.length === 0 && (
            <p className="text-sm text-muted">None yet: the app shows the goal without sources.</p>
          )}
          {sources.map((source, index) => (
            <SourceEditor
              key={index}
              source={source}
              first={index === 0}
              last={index === sources.length - 1}
              onChange={(next) => {
                change(index, next);
                setSaved(false);
              }}
              onMove={(by) => move(index, by)}
              onRemove={() => setSources((all) => all.filter((_, i) => i !== index))}
            />
          ))}
          <div>
            <Button
              type="button"
              disabled={sources.length >= MAX_SOURCES}
              onClick={() => setSources((all) => [...all, blankSource()])}
            >
              Add a source
            </Button>
          </div>
        </div>

        <ErrorText error={save.error} />
        <div className="flex items-center justify-end gap-3">
          {saved && !save.isPending && <span className="text-sm text-ok">Saved: the app is up to date.</span>}
          <Button type="submit" variant="primary" busy={save.isPending}>
            Save {labels.title.toLowerCase()}
          </Button>
        </div>
      </form>
    </Card>
  );
}

function SourceEditor({
  source,
  first,
  last,
  onChange,
  onMove,
  onRemove,
}: {
  source: VitalSource;
  first: boolean;
  last: boolean;
  onChange: (next: VitalSource) => void;
  onMove: (by: number) => void;
  onRemove: () => void;
}) {
  const summary = (lang: keyof VitalSource['summary'], text: string) =>
    onChange({ ...source, summary: { ...source.summary, [lang]: text } });
  return (
    <fieldset className="flex flex-col gap-3 rounded-xl border border-surface-high p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Published by" hint="Shown as written, in every language.">
          <Input
            required
            maxLength={200}
            value={source.name}
            onChange={(e) => onChange({ ...source, name: e.target.value })}
          />
        </Field>
        <Field label="Link">
          <Input
            required
            type="url"
            maxLength={500}
            placeholder="https://"
            value={source.url}
            onChange={(e) => onChange({ ...source, url: e.target.value })}
          />
        </Field>
      </div>
      <Field label="What it says · English">
        <Textarea
          required
          rows={2}
          maxLength={1000}
          value={source.summary.en}
          onChange={(e) => summary('en', e.target.value)}
        />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Arabic" hint="Left blank, the app shows the English.">
          <Textarea
            dir="rtl"
            rows={2}
            maxLength={1000}
            value={source.summary.ar}
            onChange={(e) => summary('ar', e.target.value)}
          />
        </Field>
        <Field label="Hebrew" hint="Left blank, the app shows the English.">
          <Textarea
            dir="rtl"
            rows={2}
            maxLength={1000}
            value={source.summary.he}
            onChange={(e) => summary('he', e.target.value)}
          />
        </Field>
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="ghost" disabled={first} onClick={() => onMove(-1)}>
          Move up
        </Button>
        <Button type="button" variant="ghost" disabled={last} onClick={() => onMove(1)}>
          Move down
        </Button>
        <Button type="button" variant="danger" onClick={onRemove}>
          Remove
        </Button>
      </div>
    </fieldset>
  );
}
