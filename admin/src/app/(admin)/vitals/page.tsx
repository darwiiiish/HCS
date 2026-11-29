'use client';

import { FormEvent, useEffect, useState } from 'react';
import { Icon } from '@/components/icons';
import {
  Button,
  cx,
  dateTime,
  ErrorText,
  Field,
  Input,
  Loading,
  Menu,
  PageHeader,
  Panel,
  Textarea,
} from '@/components/ui';
import { NoteEditor } from '@/components/note-editor';
import { useApiMutation, useVitals } from '@/lib/queries';
import {
  VITAL_LABELS,
  type GoalNote,
  type VitalName,
  type VitalSetting,
  type VitalSource,
} from '@/lib/types';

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
  const [shown, setShown] = useState<VitalName>('hydration');
  return (
    <>
      <PageHeader
        title="Vitals goals"
        subtitle="The goal each of the four vitals is measured against, and the sources the app shows for it. Saving updates every member's app at once."
      />
      {vitals.isLoading && <Loading />}
      <ErrorText error={vitals.error} />
      {vitals.data && (
        <>
          <div role="tablist" aria-label="Vitals" className="mb-5 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
            {vitals.data.map((v) => (
              <button
                key={v.vital}
                role="tab"
                aria-selected={v.vital === shown}
                onClick={() => setShown(v.vital)}
                className={cx(
                  'flex items-center gap-3 rounded-[14px] border px-4 py-3 text-left transition-colors',
                  v.vital === shown
                    ? 'border-gold/50 bg-surface-high'
                    : 'border-surface-high bg-surface-low hover:border-outline-variant',
                )}
              >
                <span className={cx('h-9 w-1 rounded-full', VITAL_INK[v.vital])} />
                <span className="min-w-0">
                  <span className="block text-sm font-semibold">{VITAL_LABELS[v.vital].title}</span>
                  <span className="block font-mono text-xs text-outline">
                    {v.target} {UNIT_LABELS[v.unit]} · {v.sources.length} source
                    {v.sources.length === 1 ? '' : 's'}
                  </span>
                </span>
              </button>
            ))}
          </div>
          {vitals.data.map((vital) => (
            <div key={vital.vital} role="tabpanel" hidden={vital.vital !== shown}>
              <VitalCard vital={vital} />
            </div>
          ))}
        </>
      )}
    </>
  );
}

const VITAL_INK: Record<VitalName, string> = {
  hydration: 'bg-ink-water',
  nutrition: 'bg-ink-feed',
  activity: 'bg-ink-move',
  care: 'bg-ink-care',
};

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
    <form onSubmit={submit}>
      <Panel
        title={labels.title}
        meta={
          vital.updatedAt.startsWith('1970') ? 'Never changed' : `Last saved ${dateTime(vital.updatedAt)}`
        }
        actions={
          <>
            {saved && !save.isPending && (
              <span className="text-sm text-ok">Saved: the app is up to date.</span>
            )}
            <Button type="submit" variant="primary" busy={save.isPending}>
              Save {labels.title.toLowerCase()}
            </Button>
          </>
        }
      >
      <ErrorText error={save.error} />
      <div className="grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <div className="flex flex-col gap-5">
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

      </div>

        <div className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[13px] font-semibold text-muted">
              Sources shown in the app <span className="font-mono text-outline">{sources.length}</span>
            </span>
            <Button
              type="button"
              size="sm"
              disabled={sources.length >= MAX_SOURCES}
              onClick={() => setSources((all) => [...all, blankSource()])}
            >
              <Icon name="plus" size={13} />
              Add a source
            </Button>
          </div>
          {sources.length === 0 && (
            <p className="rounded-[10px] border border-dashed border-outline-variant/70 px-4 py-6 text-center text-sm text-outline">
              None yet: the app shows the goal without sources.
            </p>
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
        </div>
      </div>
      </Panel>
    </form>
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
  // A new source opens to be filled in; the saved ones show as one line each.
  const [open, setOpen] = useState(!source.name);
  const summary = (lang: keyof VitalSource['summary'], text: string) =>
    onChange({ ...source, summary: { ...source.summary, [lang]: text } });
  let host = '';
  try {
    host = new URL(source.url).hostname.replace(/^www\./, '');
  } catch {
    host = source.url;
  }
  if (!open) {
    return (
      <div className="group flex items-start gap-3 rounded-[10px] border border-surface-high bg-surface-lowest/60 px-4 py-3">
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
            <span className="font-semibold">{source.name}</span>
            <a
              href={source.url}
              target="_blank"
              rel="noreferrer"
              className="font-mono text-[11px] text-outline hover:text-gold"
            >
              {host}
            </a>
          </p>
          <p className="mt-1 line-clamp-2 text-[13px] leading-relaxed text-muted">{source.summary.en}</p>
          <p className="mt-1 text-[11px] text-outline">
            {source.summary.ar || source.summary.he
              ? `Also in ${[source.summary.ar && 'Arabic', source.summary.he && 'Hebrew'].filter(Boolean).join(' and ')}`
              : 'English only'}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(true)}>
            Edit
          </Button>
          <Menu
            label={`${source.name} actions`}
            items={[
              !first && { label: 'Move up', onClick: () => onMove(-1) },
              !last && { label: 'Move down', onClick: () => onMove(1) },
              { label: 'Remove', danger: true, onClick: onRemove },
            ]}
          />
        </div>
      </div>
    );
  }
  return (
    <fieldset className="flex flex-col gap-3 rounded-[10px] border border-gold/30 bg-surface-lowest/60 p-4">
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
        <Button type="button" size="sm" variant="ghost" disabled={first} onClick={() => onMove(-1)}>
          Move up
        </Button>
        <Button type="button" size="sm" variant="ghost" disabled={last} onClick={() => onMove(1)}>
          Move down
        </Button>
        <Button type="button" size="sm" variant="danger" onClick={onRemove}>
          Remove
        </Button>
        <Button
          type="button"
          size="sm"
          disabled={!source.name || !source.url}
          onClick={() => setOpen(false)}
        >
          Done
        </Button>
      </div>
    </fieldset>
  );
}
