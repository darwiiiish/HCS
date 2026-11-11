'use client';

import { useEffect, useRef, useState } from 'react';
import { Button, ErrorText, Field, Input, PageHeader, Select } from '@/components/ui';
import { ZoneEditorModal } from '@/components/zone-editor';
import { tokens } from '@/lib/api';
import { useStalls } from '@/lib/queries';

type Sample = { time: number; state: string; confidence: number; person: boolean; heads: [number, number][] };
type Run = {
  id: string; stage: string; model: string; confidence: number; processed: number;
  expected?: number; counts?: Record<string, number>; samples?: Sample[]; sampleFps?: number; error?: string;
};

async function lab(path: string, options?: RequestInit, retry = true): Promise<Response> {
  const headers = new Headers(options?.headers);
  if (tokens.accessToken) headers.set('Authorization', `Bearer ${tokens.accessToken}`);
  const response = await fetch(`/api/test-lab/${path}`, { ...options, headers, cache: 'no-store' });
  if (response.status === 401 && retry && await tokens.refresh()) return lab(path, options, false);
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.message ?? `Request failed (${response.status}).`);
  }
  return response;
}

const label = (state: string) => state === 'lying_down' ? 'Lying down' : state[0].toUpperCase() + state.slice(1);

export default function TestLab() {
  const [source, setSource] = useState<'upload' | 'youtube'>('upload');
  const [models, setModels] = useState<string[]>([]);
  const [model, setModel] = useState('');
  const [run, setRun] = useState<Run>();
  const [error, setError] = useState<unknown>();
  const [busy, setBusy] = useState(false);
  const [videoUrl, setVideoUrl] = useState('');
  const [cameraId, setCameraId] = useState('');
  const [editing, setEditing] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const stalls = useStalls();
  const cameras = stalls.data?.flatMap(stall => stall.cameras) ?? [];
  const camera = cameras.find(item => item.id === cameraId);

  useEffect(() => {
    const controller = new AbortController();
    lab('models', { signal: controller.signal }).then(res => res.json()).then(data => {
      setModels(data.models);
      setModel(data.default);
    }).catch(err => { if (!controller.signal.aborted) setError(err); });
    return () => controller.abort();
  }, []);

  const id = run?.id;
  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    let preview = '';
    async function poll() {
      try {
        const result: Run = await (await lab(`runs/${id}`, { signal: controller.signal })).json();
        if (controller.signal.aborted) return;
        setRun(result);
        if (result.stage === 'Failed') {
          setBusy(false);
        } else if (result.stage === 'Done') {
          setBusy(false);
          const media = await (await lab(`runs/${id}/video`, { signal: controller.signal })).blob();
          if (controller.signal.aborted) return;
          preview = URL.createObjectURL(media);
          setVideoUrl(preview);
        } else {
          timer = setTimeout(poll, 2000);
        }
      } catch (err) {
        if (!controller.signal.aborted) { setError(err); setBusy(false); }
      }
    }
    void poll();
    return () => {
      controller.abort();
      clearTimeout(timer);
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [id]);

  async function start(form: FormData) {
    if (busy) return;
    const file = form.get('video');
    if (source === 'upload' && (!(file instanceof File) || !file.size || file.size > 100 * 1024 * 1024)) {
      setError(new Error('Choose a video up to 100 MB.'));
      return;
    }
    setError(undefined);
    setBusy(true);
    setRun(undefined);
    setVideoUrl('');
    try {
      const res = await lab('runs', {
        method: 'POST',
        headers: {
          'Content-Type': source === 'youtube' ? 'application/json' : 'application/octet-stream',
          'X-Model': model,
          'X-Confidence': String(form.get('confidence')),
          'X-Start': String(form.get('start')),
          'X-Duration': String(form.get('duration')),
        },
        body: source === 'youtube' ? JSON.stringify(form.get('url')) : file as File,
      });
      setRun(await res.json());
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader title="Test Lab" subtitle="Run stall footage through the vision model and inspect what it sees." />
      <div className="grid gap-8 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section aria-labelledby="new-run">
          <h2 id="new-run" className="mb-4 border-b border-surface-high pb-2 font-semibold">New video run</h2>
          <form action={start} className="grid gap-4">
            <div className="flex gap-2" aria-label="Video source" role="group">
              <Button type="button" aria-pressed={source === 'upload'} disabled={busy} variant={source === 'upload' ? 'secondary' : 'ghost'} onClick={() => setSource('upload')}>Upload video</Button>
              <Button type="button" aria-pressed={source === 'youtube'} disabled={busy} variant={source === 'youtube' ? 'secondary' : 'ghost'} onClick={() => setSource('youtube')}>YouTube link</Button>
            </div>
            {source === 'upload' ? (
              <Field label="Video file" hint="Up to 100 MB."><Input name="video" type="file" accept="video/*" required /></Field>
            ) : (
              <Field label="YouTube URL" hint="Use a link to a recorded video."><Input name="url" type="url" placeholder="https://www.youtube.com/watch?v=…" required /></Field>
            )}
            <Field label="Model"><Select value={model} onChange={e => setModel(e.target.value)}>
              {models.map(item => <option key={item}>{item}</option>)}
            </Select></Field>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Confidence"><Input name="confidence" type="number" defaultValue="0.35" min=".05" max=".95" step=".01" required /></Field>
              <Field label="Start (seconds)"><Input name="start" type="number" defaultValue="0" min="0" max="86400" required /></Field>
              <Field label="Length (seconds)" hint="Up to 5 minutes."><Input name="duration" type="number" defaultValue="60" min="1" max="300" required /></Field>
            </div>
            <div><Button type="submit" variant="primary" disabled={busy || !model}>{busy ? 'Run in progress…' : 'Run model'}</Button></div>
          </form>
        </section>

        <section aria-labelledby="zone-test">
          <h2 id="zone-test" className="mb-4 border-b border-surface-high pb-2 font-semibold">Water &amp; feed zones</h2>
          <p className="mb-4 text-sm text-muted">Choose the camera that recorded the clip to check how often the detected head lands inside its saved zones.</p>
          <Field label="Camera"><Select value={cameraId} onChange={e => setCameraId(e.target.value)}>
            <option value="">Choose a camera</option>
            {cameras.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </Select></Field>
          <ErrorText error={stalls.error} />
          {camera && <div className="mt-3 space-y-3">
            <Button onClick={() => setEditing(true)}>Edit camera zones</Button>
            {camera.zones?.length ? <ul className="divide-y divide-surface-high text-sm">
              {camera.zones.map(zone => {
                const hits = run?.samples?.filter(sample => sample.heads.some(([x, y]) =>
                  x >= zone.x && x <= zone.x + zone.w && y >= zone.y && y <= zone.y + zone.h,
                )).length;
                return <li key={zone.id} className="flex justify-between gap-3 py-2">
                  <span>{zone.label} · {zone.kind}</span>
                  <span className="text-muted">{hits === undefined ? 'Run a video to check' : `${hits} / ${run?.processed} sampled frames`}</span>
                </li>;
              })}
            </ul> : <p className="text-sm text-muted">This camera has no saved zones.</p>}
          </div>}
          {editing && camera && <ZoneEditorModal camera={camera} onClose={() => setEditing(false)} />}
        </section>
      </div>

      <div className="mt-5 space-y-3" aria-live="polite">
        <ErrorText error={error ?? run?.error} />
        {busy && <p className="text-sm text-muted">{run?.stage ?? 'Submitting video'}{run?.expected ? ` · ${run.processed} / ${run.expected} frames` : ''}</p>}
      </div>
      {run?.samples && <section className="mt-8 border-t border-surface-high pt-4">
        <h2 className="font-semibold">Frame check</h2>
        <p className="mb-3 text-sm text-muted">{run.model} · {run.processed} sampled frames at {run.sampleFps} fps · confidence ≥ {run.confidence.toFixed(2)}</p>
        {videoUrl ? <video ref={video} className="w-full max-w-3xl rounded-xl bg-black" src={videoUrl} controls playsInline />
          : !error && <p className="text-sm text-muted">Loading annotated video…</p>}
        <dl className="my-4 flex flex-wrap gap-x-6 gap-y-2 text-sm">
          {Object.entries(run.counts ?? {}).map(([state, count]) => <div key={state}><dt className="text-muted">{label(state)}</dt><dd>{count} frames</dd></div>)}
        </dl>
        <details>
          <summary className="cursor-pointer text-sm font-semibold text-gold">Review sampled frames</summary>
          <div className="mt-2 max-h-80 overflow-auto">
            <table className="w-full text-left text-sm">
              <thead><tr><th scope="col">Clip time</th><th scope="col">Detection</th><th scope="col">Confidence</th><th scope="col">Person</th></tr></thead>
              <tbody className="divide-y divide-surface-high">
                {run.samples.map(sample => <tr key={sample.time}>
                  <td><button type="button" className="py-2 text-gold underline disabled:text-muted" disabled={!videoUrl} onClick={() => {
                    if (video.current) { video.current.pause(); video.current.currentTime = sample.time; }
                  }}>{sample.time.toFixed(1)} s</button></td>
                  <td>{label(sample.state)}</td><td>{sample.confidence ? sample.confidence.toFixed(2) : '—'}</td><td>{sample.person ? 'Seen' : '—'}</td>
                </tr>)}
              </tbody>
            </table>
          </div>
        </details>
      </section>}
    </>
  );
}
