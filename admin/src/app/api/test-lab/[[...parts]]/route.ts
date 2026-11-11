import { NextRequest } from 'next/server';

const MAX_UPLOAD = 100 * 1024 * 1024;
const api = process.env.TEST_LAB_AUTH_URL ?? 'http://api:3000';
const lab = process.env.TEST_LAB_URL ?? 'http://test-lab:8100';

async function proxy(request: NextRequest, context: { params: Promise<{ parts?: string[] }> }) {
  const authorization = request.headers.get('authorization');
  if (!authorization?.startsWith('Bearer ')) {
    return Response.json({ message: 'Sign in as an admin.' }, { status: 401 });
  }

  try {
    const access = await fetch(`${api}/admin/stalls`, {
      headers: { authorization }, cache: 'no-store', signal: AbortSignal.timeout(8000),
    });
    await access.body?.cancel();
    if (!access.ok) {
      const status = [401, 403, 429].includes(access.status) ? access.status : 503;
      return Response.json({ message: 'Could not verify admin access.' }, { status });
    }

    const { parts = [] } = await context.params;
    const [resource, id, output] = parts;
    const valid = request.method === 'POST'
      ? resource === 'runs' && parts.length === 1
      : (resource === 'models' && parts.length === 1) ||
        (resource === 'runs' && /^[a-f0-9]{32}$/.test(id ?? '') &&
          (parts.length === 2 || (parts.length === 3 && output === 'video')));
    if (!valid) return Response.json({ message: 'Unknown Test Lab endpoint.' }, { status: 404 });

    const headers = new Headers();
    let body: ArrayBuffer | undefined;
    if (request.method === 'POST') {
      const length = Number(request.headers.get('content-length'));
      if (!Number.isSafeInteger(length) || length < 1 || length > MAX_UPLOAD) {
        return Response.json({ message: 'Choose a video up to 100 MB.' }, { status: 413 });
      }
      for (const key of ['content-type', 'x-model', 'x-confidence', 'x-start', 'x-duration']) {
        const value = request.headers.get(key);
        if (value) headers.set(key, value);
      }
      body = await request.arrayBuffer();
    }
    const result = await fetch(`${lab}/${parts.join('/')}`, {
      method: request.method, headers, body, cache: 'no-store', signal: AbortSignal.timeout(60000),
    });
    return new Response(result.body, {
      status: result.status,
      headers: { 'Content-Type': result.headers.get('content-type') ?? 'application/json', 'Cache-Control': 'no-store' },
    });
  } catch {
    return Response.json({ message: 'Test Lab is temporarily unavailable.' }, { status: 503 });
  }
}

export const GET = proxy;
export const POST = proxy;
