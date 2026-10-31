'use client';

import type { GoalNote } from '@/lib/types';
import { Field, Textarea } from './ui';

/** The longest a "why" text may be (the API's MAX_NOTE). */
const MAX_NOTE = 2000;

/**
 * What a goal's "why" sheet says above its sources, in English, Arabic and
 * Hebrew; Arabic or Hebrew left empty reads in English.
 */
export function NoteEditor({
  title,
  hint,
  note,
  onChange,
}: {
  title: string;
  hint: string;
  note: GoalNote;
  onChange: (next: GoalNote) => void;
}) {
  const set = (lang: keyof GoalNote, text: string) => onChange({ ...note, [lang]: text });
  return (
    <fieldset className="flex flex-col gap-3 rounded-xl border border-surface-high p-4">
      <legend className="px-1 text-xs font-semibold uppercase tracking-wider text-muted">{title}</legend>
      <p className="text-xs text-outline">{hint}</p>
      <Field label="English">
        <Textarea rows={3} maxLength={MAX_NOTE} value={note.en} onChange={(e) => set('en', e.target.value)} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Arabic" hint="Left empty, the app shows the English.">
          <Textarea dir="rtl" rows={3} maxLength={MAX_NOTE} value={note.ar} onChange={(e) => set('ar', e.target.value)} />
        </Field>
        <Field label="Hebrew" hint="Left empty, the app shows the English.">
          <Textarea dir="rtl" rows={3} maxLength={MAX_NOTE} value={note.he} onChange={(e) => set('he', e.target.value)} />
        </Field>
      </div>
    </fieldset>
  );
}
