'use client';

import { useMutation } from '@tanstack/react-query';
import { ReactNode, useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import type { Camera, VisionStatus, VlmCheck, Zone } from '@/lib/types';
import { LiveVideo } from './live-player';
import { Badge, Button, cx, ErrorText, Modal, percent } from './ui';
import { ZoneBox } from './zone-editor';

/** Frames wider than this are scaled down before they are sent. */
const MAX_WIDTH = 1280;
const ZONE_COLOR = { feed: '#ecbf84', water: '#38bdf8' };

/**
 * Draws [source] with the camera's feeders and waterers outlined and
 * labelled, as the model is told to expect, and returns it as a JPEG.
 */
async function frameWithZones(
  source: CanvasImageSource,
  width: number,
  height: number,
  zones: Zone[],
): Promise<Blob> {
  const scale = Math.min(1, MAX_WIDTH / width);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const g = canvas.getContext('2d')!;
  g.drawImage(source, 0, 0, canvas.width, canvas.height);

  const line = Math.max(2, Math.round(canvas.width / 400));
  const font = Math.max(12, Math.round(canvas.width / 60));
  g.font = `600 ${font}px sans-serif`;
  g.textBaseline = 'top';
  for (const z of zones) {
    const x = z.x * canvas.width;
    const y = z.y * canvas.height;
    g.strokeStyle = g.fillStyle = ZONE_COLOR[z.kind];
    g.lineWidth = line;
    g.strokeRect(x, y, z.w * canvas.width, z.h * canvas.height);
    const pad = Math.round(font / 4);
    g.fillRect(x, y, g.measureText(z.label).width + pad * 2, font + pad * 2);
    g.fillStyle = '#000';
    g.fillText(z.label, x + pad, y + pad);
  }
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not encode the frame.'))), 'image/jpeg', 0.88),
  );
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('That file is not a picture this browser can read.'));
    img.src = URL.createObjectURL(file);
  });
}

const POSTURE: Record<string, string> = {
  standing: 'Standing',
  lying_sternal: 'Lying (sternal)',
  lying_lateral: 'Lying flat (lateral)',
  rolling: 'Rolling',
  not_visible: 'Not in view',
  unclear: 'Unclear',
};

const words = (s: string) => s.replace(/_/g, ' ');

function yoloPosture(s: VisionStatus | null): string {
  if (!s) return '—';
  if (s.horse === false) return 'Out of the stall';
  if (!s.posture) return 'No horse seen';
  return `${s.posture === 'lying_down' ? 'Lying down' : 'Standing'}${
    s.confidence !== null ? ` ${percent(s.confidence)}` : ''
  }`;
}

/**
 * The VLM check: grab the live frame (or upload a picture), send it with
 * the stall's context to a Claude vision model, and set its answer beside
 * what the YOLO pipeline says, to judge whether a VLM reads the stall right.
 */
export function VlmCheckModal({ camera, onClose }: { camera: Camera; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const [note, setNote] = useState('');
  const [frame, setFrame] = useState<{ url: string; source: 'live' | 'upload' } | null>(null);
  const zones = camera.zones ?? [];

  const ask = useMutation({
    mutationFn: ({ blob, source }: { blob: Blob; source: 'live' | 'upload' }) => {
      const form = new FormData();
      form.append('frame', blob, 'frame.jpg');
      form.append('source', source);
      if (note.trim()) form.append('note', note.trim());
      return api<VlmCheck>(`/admin/cameras/${camera.id}/vlm-check`, { method: 'POST', body: form });
    },
  });

  useEffect(() => () => {
    if (frame) URL.revokeObjectURL(frame.url);
  }, [frame]);

  async function send(blob: Blob, source: 'live' | 'upload') {
    setFrame({ url: URL.createObjectURL(blob), source });
    ask.mutate({ blob, source });
  }

  async function captureLive() {
    const v = video.current;
    if (!v || !v.videoWidth) {
      alert('The live picture is not playing yet.');
      return;
    }
    await send(await frameWithZones(v, v.videoWidth, v.videoHeight, zones), 'live');
  }

  async function upload(f: File) {
    const img = await loadImage(f);
    await send(await frameWithZones(img, img.naturalWidth, img.naturalHeight, zones), 'upload');
    URL.revokeObjectURL(img.src);
  }

  function backToLive() {
    setFrame(null);
    ask.reset();
  }

  return (
    <Modal title={`Ask VLM · ${camera.name}`} onClose={onClose} wide>
      <p className="mb-3 text-sm text-muted">
        Sends one frame, with the feeders and waterers drawn on it and what the server knows about
        the stall (horse, time, YOLO&apos;s reading, today&apos;s events), to a vision-language model,
        and shows its answer next to YOLO&apos;s.
      </p>

      {frame ? (
        <img src={frame.url} alt="The frame sent" className="w-full rounded-xl bg-black" />
      ) : (
        <LiveVideo cameraId={camera.id} videoRef={video}>
          <div className="pointer-events-none absolute inset-0">
            {zones.map((z) => (
              <ZoneBox key={z.id} zone={z} />
            ))}
          </div>
        </LiveVideo>
      )}

      <textarea
        value={note}
        onChange={(e) => setNote(e.target.value)}
        maxLength={500}
        rows={2}
        placeholder="Optional: what you expect or want asked, e.g. “She should be drinking at the waterer.”"
        className="mt-3 w-full rounded-xl border border-surface-high bg-surface px-3 py-2 text-sm text-on-surface outline-none placeholder:text-outline focus:border-gold/70"
      />

      <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
        <input
          ref={file}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) upload(f).catch((err: Error) => alert(err.message));
          }}
        />
        {frame && <Button onClick={backToLive}>Back to live</Button>}
        <Button onClick={() => file.current?.click()} disabled={ask.isPending}>
          Upload picture…
        </Button>
        {frame ? (
          <Button
            variant="primary"
            busy={ask.isPending}
            onClick={async () => send(await (await fetch(frame.url)).blob(), frame.source)}
          >
            Ask again
          </Button>
        ) : (
          <Button variant="primary" busy={ask.isPending} disabled={!camera.streamUrl} onClick={captureLive}>
            Capture &amp; ask
          </Button>
        )}
      </div>

      <div className="mt-4">
        <ErrorText error={ask.error} />
        {ask.isPending && <p className="text-sm text-muted">The model is looking at the frame…</p>}
        {ask.data && <Result check={ask.data} />}
      </div>
    </Modal>
  );
}

function Result({ check }: { check: VlmCheck }) {
  const v = check.verdict;
  const doing =
    v.activity === 'eating' || v.activity === 'drinking'
      ? `${words(v.activity)}${v.zone_label ? ` at ${v.zone_label}` : ''}`
      : v.at_zone === 'feed' || v.at_zone === 'water'
        ? `at ${v.zone_label || v.at_zone}, ${words(v.activity)}`
        : words(v.activity);
  return (
    <div className="space-y-4 rounded-xl border border-surface-high p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={v.concern === 'urgent' ? 'danger' : v.concern === 'watch' ? 'gold' : 'ok'}>
          {v.concern === 'none' ? 'No concern' : v.concern}
        </Badge>
        <Badge>{v.confidence} confidence</Badge>
        {v.image_quality !== 'good' && <Badge tone="gold">{v.image_quality} image</Badge>}
      </div>
      <p className="text-on-surface">{v.summary}</p>

      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs uppercase tracking-wider text-muted">
            <th className="pb-2 font-semibold"></th>
            <th className="pb-2 font-semibold">VLM</th>
            <th className="pb-2 font-semibold">YOLO</th>
            <th className="pb-2"></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-surface-high">
          <Row label="Posture" vlm={POSTURE[v.posture]} yolo={yoloPosture(check.yolo)} agrees={check.agrees.posture} />
          <Row
            label="Doing"
            vlm={doing}
            yolo={check.yolo ? (check.yolo.doing ?? 'not at a feeder or waterer') : '—'}
            agrees={check.agrees.doing}
          />
          <Row
            label="Person"
            vlm={v.person_present ? v.person_activity || 'in the stall' : 'nobody'}
            yolo={check.yolo ? (check.yolo.person ? 'in the stall' : 'nobody') : '—'}
            agrees={check.agrees.person}
          />
        </tbody>
      </table>

      {v.concern_signs.length > 0 && (
        <p className="text-sm">
          <span className="font-semibold uppercase tracking-wider text-xs text-muted">Signs </span>
          {v.concern_signs.map(words).join(', ')}
        </p>
      )}
      <p className="text-sm text-muted">
        <span className="font-semibold uppercase tracking-wider text-xs">Evidence </span>
        {v.evidence}
      </p>

      <details className="text-sm">
        <summary className="cursor-pointer text-muted">What the model was told</summary>
        <pre className="mt-2 whitespace-pre-wrap rounded-lg bg-surface p-3 font-mono text-xs text-muted">
          {check.context}
        </pre>
      </details>
      <p className="text-xs text-outline">
        {check.model} · {(check.latencyMs / 1000).toFixed(1)} s · {check.usage.inputTokens} in /{' '}
        {check.usage.outputTokens} out tokens
      </p>
    </div>
  );
}

function Row({
  label,
  vlm,
  yolo,
  agrees,
}: {
  label: string;
  vlm: ReactNode;
  yolo: ReactNode;
  agrees: boolean | null;
}) {
  return (
    <tr>
      <td className="py-2 pr-3 text-xs font-semibold uppercase tracking-wider text-muted">{label}</td>
      <td className="py-2 pr-3">{vlm}</td>
      <td className="py-2 pr-3 text-muted">{yolo}</td>
      <td className={cx('py-2 text-right text-xs font-semibold', agrees ? 'text-ok' : 'text-danger')}>
        {agrees === null ? '' : agrees ? 'agree' : 'differ'}
      </td>
    </tr>
  );
}
