'use client';

import { PointerEvent, useRef, useState } from 'react';
import { useApiMutation } from '@/lib/queries';
import type { Camera, Zone } from '@/lib/types';
import { LiveVideo } from './live-player';
import { Button, cx, ErrorText, Input, Modal, Select } from './ui';

/** Litres a minute an automatic waterer gives, and kg of hay a horse eats a minute. */
const DEFAULT_RATE = { water: 4, feed: 0.03 };

const clamp = (v: number) => Math.min(1, Math.max(0, v));

/**
 * Where a camera's feeder and waterer are. The admin drags a box over the
 * live picture for each; the YOLO pipeline counts the time the horse's head
 * spends inside one as eating or drinking, at the area's rate.
 */
export function ZoneEditorModal({ camera, onClose }: { camera: Camera; onClose: () => void }) {
  const [zones, setZones] = useState<Zone[]>(camera.zones ?? []);
  const [draft, setDraft] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  const [kind, setKind] = useState<Zone['kind']>('feed');
  const area = useRef<HTMLDivElement>(null);
  const save = useApiMutation<void>(
    () => ({ path: `/admin/cameras/${camera.id}/zones`, method: 'PUT', body: { zones } }),
    [['stalls']],
  );

  const point = (event: PointerEvent) => {
    const box = area.current!.getBoundingClientRect();
    return { x: clamp((event.clientX - box.left) / box.width), y: clamp((event.clientY - box.top) / box.height) };
  };

  function finish() {
    if (!draft) return;
    const x = Math.min(draft.x0, draft.x1);
    const y = Math.min(draft.y0, draft.y1);
    const w = Math.abs(draft.x1 - draft.x0);
    const h = Math.abs(draft.y1 - draft.y0);
    setDraft(null);
    if (w < 0.02 || h < 0.02) return;
    const n = zones.filter((z) => z.kind === kind).length + 1;
    setZones([
      ...zones,
      {
        id: `${kind}-${Date.now().toString(36)}`,
        kind,
        label: kind === 'water' ? `Waterer ${n}` : `Feeder ${n}`,
        x: +x.toFixed(4),
        y: +y.toFixed(4),
        w: +Math.max(0.01, w).toFixed(4),
        h: +Math.max(0.01, h).toFixed(4),
        rate: DEFAULT_RATE[kind],
      },
    ]);
  }

  const update = (id: string, patch: Partial<Zone>) =>
    setZones(zones.map((z) => (z.id === id ? { ...z, ...patch } : z)));

  return (
    <Modal title={`Feeding & water areas · ${camera.name}`} onClose={onClose} wide>
      <p className="mb-3 text-sm text-muted">
        Choose what you are marking, then drag a box over it in the picture. While the horse&apos;s
        head is inside a box, the AI counts it as eating or drinking.
      </p>
      <div className="mb-3 flex items-center gap-2 text-sm">
        <span className="text-muted">Draw:</span>
        {(['feed', 'water'] as const).map((k) => (
          <Button key={k} variant={kind === k ? 'primary' : 'ghost'} onClick={() => setKind(k)}>
            {k === 'feed' ? 'Feeder' : 'Waterer'}
          </Button>
        ))}
      </div>

      <LiveVideo cameraId={camera.id}>
        <div
          ref={area}
          className="absolute inset-0 cursor-crosshair touch-none select-none"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            const p = point(e);
            setDraft({ x0: p.x, y0: p.y, x1: p.x, y1: p.y });
          }}
          onPointerMove={(e) => draft && setDraft({ ...draft, x1: point(e).x, y1: point(e).y })}
          onPointerUp={finish}
        >
          {zones.map((z) => (
            <ZoneBox key={z.id} zone={z} />
          ))}
          {draft && (
            <div
              className="absolute border-2 border-dashed border-white"
              style={{
                left: `${Math.min(draft.x0, draft.x1) * 100}%`,
                top: `${Math.min(draft.y0, draft.y1) * 100}%`,
                width: `${Math.abs(draft.x1 - draft.x0) * 100}%`,
                height: `${Math.abs(draft.y1 - draft.y0) * 100}%`,
              }}
            />
          )}
        </div>
      </LiveVideo>

      <div className="mt-4 space-y-2">
        {zones.map((z) => (
          <div key={z.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-surface-high p-2">
            <Select
              value={z.kind}
              onChange={(e) => update(z.id, { kind: e.target.value as Zone['kind'] })}
              style={{ width: 120, flex: "none" }}
            >
              <option value="feed">Feeder</option>
              <option value="water">Waterer</option>
            </Select>
            <Input
              value={z.label}
              onChange={(e) => update(z.id, { label: e.target.value })}
              style={{ width: "auto", flex: "1 1 10rem" }}
              aria-label="Name"
            />
            <Input
              type="number"
              min={0.001}
              step="any"
              value={z.rate}
              onChange={(e) => update(z.id, { rate: Number(e.target.value) })}
              style={{ width: 90, flex: "none" }}
              aria-label="Rate"
            />
            <span className="text-xs text-muted">{z.kind === 'water' ? 'L / min' : 'kg / min'}</span>
            <Button variant="ghost" onClick={() => setZones(zones.filter((x) => x.id !== z.id))}>
              Remove
            </Button>
          </div>
        ))}
        {!zones.length && <p className="text-sm text-outline">No areas yet.</p>}
      </div>

      <ErrorText error={save.error} />
      <div className="mt-4 flex justify-end gap-2">
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="primary" busy={save.isPending} onClick={() => save.mutate(undefined, { onSuccess: onClose })}>
          Save areas
        </Button>
      </div>
    </Modal>
  );
}

/** A feeder or waterer drawn over the picture; [active] while the horse is at it. */
export function ZoneBox({ zone, active }: { zone: Zone; active?: boolean }) {
  return (
    <div
      className={cx(
        'pointer-events-none absolute border-2',
        zone.kind === 'water' ? 'border-sky-400' : 'border-gold',
        active
          ? zone.kind === 'water'
            ? 'animate-pulse bg-sky-400/40'
            : 'animate-pulse bg-gold/40'
          : zone.kind === 'water'
            ? 'bg-sky-400/15'
            : 'bg-gold/15',
      )}
      style={{
        left: `${zone.x * 100}%`,
        top: `${zone.y * 100}%`,
        width: `${zone.w * 100}%`,
        height: `${zone.h * 100}%`,
      }}
    >
      <span
        className={cx(
          'absolute left-0 top-0 px-1 text-[11px] font-semibold text-black',
          zone.kind === 'water' ? 'bg-sky-400' : 'bg-gold',
        )}
      >
        {zone.label}
      </span>
    </div>
  );
}
