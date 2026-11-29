'use client';

import { FormEvent, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { type ServerHealth, useServerHealth } from '@/lib/server-health';
import { Icon } from './icons';
import { Button, ErrorText } from './ui';

/** Shown across the portal only while the host needs or has queued a restart. */
export function RebootNotice() {
  const health = useServerHealth();
  const queries = useQueryClient();
  const control = health.data?.reboot;
  const host = health.data?.host;
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const available = control?.available === true;
  const required = available ? control.required : host?.available && host.system?.rebootRequired;
  const pending = available && control.pending;

  async function restart(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const result = await api<Extract<ServerHealth['reboot'], { available: true }>>('/admin/server-health/reboot', {
        method: 'POST', body: { confirm: true },
      });
      queries.setQueryData<ServerHealth>(['server-health'], (previous) => previous ? { ...previous, reboot: result } : previous);
      dialog.current?.close();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
      void health.refetch();
    }
  }

  if (!required && !pending) return null;
  return (
    <>
      <section aria-label="Server restart notification" role="status" className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-[14px] border border-gold/40 bg-gold/10 p-4">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <Icon name="alert" size={22} className="mt-0.5 shrink-0 text-gold" />
          <div>
            <h2 className="text-base font-semibold text-gold">{pending ? 'Restart requested' : 'Server restart needed'}</h2>
            <p className="mt-1 text-sm text-muted">
              {pending ? 'The server will restart shortly. The portal and live video will return when it is ready.' : 'Restart the server to finish applying installed updates.'}
            </p>
            {!available && <p className="mt-1 text-sm text-outline">Restart control is temporarily unavailable.</p>}
          </div>
        </div>
        <Button variant="primary" disabled={!available || pending} onClick={() => { setError(null); dialog.current?.showModal(); }}>
          {pending ? 'Restarting…' : 'Restart server'}
        </Button>
      </section>
      <dialog ref={dialog} aria-labelledby="restart-dialog-title" aria-describedby="restart-dialog-description"
        onCancel={(event) => { if (busy) event.preventDefault(); }}
        className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-[16px] border border-surface-high bg-surface-low p-6 text-on-surface backdrop:bg-black/70">
        <form onSubmit={restart} aria-busy={busy}>
          <h2 id="restart-dialog-title" className="font-serif text-xl">Restart the server?</h2>
          <p id="restart-dialog-description" className="mt-3 text-sm leading-relaxed text-muted">
            The portal, API and live video will be briefly unavailable. The restart will begin in about 15 seconds after you confirm.
          </p>
          <ErrorText error={error} />
          <div className="mt-6 flex justify-end gap-3">
            <Button type="button" autoFocus disabled={busy} onClick={() => dialog.current?.close()}>Cancel</Button>
            <Button type="submit" variant="danger" disabled={busy} busy={busy}>Restart server</Button>
          </div>
        </form>
      </dialog>
    </>
  );
}
