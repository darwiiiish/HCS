'use client';

import { FormEvent, useState } from 'react';
import { useApiMutation } from '@/lib/queries';
import type { DailyReport } from '@/lib/types';
import { Button, ErrorText, Field, Input, Modal } from './ui';

/**
 * Rewrites a filed report's words. The figures stay the measured ones, and
 * the nightly job leaves an edited report alone.
 */
export function ReportFormModal({
  horseId,
  report,
  onClose,
}: {
  horseId: string;
  report: DailyReport;
  onClose: () => void;
}) {
  const [title, setTitle] = useState(report.title);
  const [mood, setMood] = useState(report.mood);
  const save = useApiMutation<void>(
    () => ({ path: `/admin/reports/${report.id}`, method: 'PATCH', body: { title, mood } }),
    [['horse', horseId, 'reports']],
  );

  function submit(event: FormEvent) {
    event.preventDefault();
    save.mutate(undefined, { onSuccess: onClose });
  }

  return (
    <Modal title={`Report for ${report.date}`} onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field label="Title">
          <Input required value={title} onChange={(e) => setTitle(e.target.value)} />
        </Field>
        <Field label="Mood" hint={'Finishes "<horse> was … today".'}>
          <Input required value={mood} onChange={(e) => setMood(e.target.value)} />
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
