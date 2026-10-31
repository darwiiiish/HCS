import { JobLock } from '../src/core/job-lock';
import { Harness, startApp } from './harness';

/** A promise and the means to settle it, to hold a job where the test wants. */
function gate(): { wait: Promise<void>; open: () => void } {
  let open = () => {};
  const wait = new Promise<void>((resolve) => (open = resolve));
  return { wait, open };
}

describe('JobLock', () => {
  let h: Harness;
  let lock: JobLock;

  beforeAll(async () => {
    h = await startApp();
    lock = h.app.get(JobLock);
  });
  afterAll(() => h.close());

  it('runs a job once at a time, and lets the next run through after it', async () => {
    const held = gate();
    const first = lock.run('test-once', () => held.wait);
    // Let the first take the lease.
    await new Promise((resolve) => setTimeout(resolve, 100));
    let ran = false;
    expect(await lock.run('test-once', async () => void (ran = true))).toBe(false);
    expect(ran).toBe(false);
    held.open();
    expect(await first).toBe(true);
    expect(await lock.run('test-once', async () => void (ran = true))).toBe(true);
    expect(ran).toBe(true);
  });

  it('keeps the job held for holdMs, so a copy firing a moment later skips it', async () => {
    expect(await lock.run('test-hold', async () => {}, { holdMs: 600 })).toBe(true);
    expect(await lock.run('test-hold', async () => {})).toBe(false);
    await new Promise((resolve) => setTimeout(resolve, 700));
    expect(await lock.run('test-hold', async () => {})).toBe(true);
  });

  it('gives the job back when it fails', async () => {
    await expect(lock.run('test-fail', async () => Promise.reject(new Error('boom')))).rejects.toThrow('boom');
    expect(await lock.run('test-fail', async () => {})).toBe(true);
  });

  it('holds no connection while jobs run, so many at once still reach the database', async () => {
    const held = gate();
    const jobs = Array.from({ length: 15 }, (_, i) =>
      lock.run(`test-many-${i}`, async () => {
        await held.wait;
        await h.prisma.user.count();
      }),
    );
    await new Promise((resolve) => setTimeout(resolve, 200));
    // With every job waiting, the pool is still free for anything else.
    expect(await h.prisma.user.count()).toBeGreaterThanOrEqual(0);
    held.open();
    expect(await Promise.all(jobs)).toEqual(Array(15).fill(true));
  });
});
