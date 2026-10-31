import { BeforeApplicationShutdown, Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { PrismaService } from './prisma.service';

/**
 * Keeps a scheduled job to one copy of the API. With several copies
 * (`docker compose up --scale api=3`) every copy's timers fire; the first
 * to take the job's lease (a row in job_leases, until a time by the
 * database's clock) runs it, and the others skip, with nothing extra to run.
 *
 * Taking and giving back the lease are one short query each, so no database
 * connection is held while the job runs: the job's own queries have the
 * whole pool. (An advisory lock held in a transaction for the length of the
 * job kept one connection per running job, and with several jobs at once
 * the small pool ran dry and the jobs timed out.) A copy that stops gives
 * back the leases it holds; one that dies with a lease loses it when it runs
 * out, at most [timeoutMs] + [holdMs] later.
 */
@Injectable()
export class JobLock implements BeforeApplicationShutdown {
  private readonly logger = new Logger(JobLock.name);

  /** The leases this copy holds while their jobs run, by holder. */
  private readonly held = new Set<string>();

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Runs [job] unless another copy is running [name]; true if it ran.
   *
   * [holdMs] keeps the lease at least that long, so copies whose timers fire
   * a moment later still find it taken instead of running the job again.
   * [timeoutMs] is the longest the job is expected to take: past it, the
   * lease runs out and another copy may start the job.
   */
  async run(
    name: string,
    job: () => Promise<void>,
    { holdMs = 0, timeoutMs = 60_000 }: { holdMs?: number; timeoutMs?: number } = {},
  ): Promise<boolean> {
    const started = Date.now();
    const holder = randomUUID();
    const leaseMs = Math.ceil(timeoutMs + holdMs);
    const taken = await this.prisma.$queryRaw<{ name: string }[]>`
      INSERT INTO job_leases (name, holder, held_until)
      VALUES (${name}, ${holder}::uuid, now() + ${leaseMs}::int * interval '1 millisecond')
      ON CONFLICT (name) DO UPDATE
        SET holder = EXCLUDED.holder, held_until = EXCLUDED.held_until
        WHERE job_leases.held_until <= now()
      RETURNING name`;
    if (taken.length === 0) return false;
    this.held.add(holder);
    try {
      await job();
    } finally {
      this.held.delete(holder);
      await this.release(name, holder, Math.max(0, Math.ceil(holdMs - (Date.now() - started))));
    }
    return true;
  }

  /** Stopping (a deploy, say): another copy may take over at once. */
  async beforeApplicationShutdown(): Promise<void> {
    if (this.held.size === 0) return;
    try {
      await this.prisma.jobLease.deleteMany({ where: { holder: { in: [...this.held] } } });
    } catch (error) {
      this.logger.warn(`Leases not given back on shutdown: ${(error as Error).message}`);
    }
  }

  /** Gives the lease back, kept [restMs] longer for [holdMs]'s sake. */
  private async release(name: string, holder: string, restMs: number): Promise<void> {
    try {
      await this.prisma.$executeRaw`
        UPDATE job_leases
        SET held_until = now() + ${restMs}::int * interval '1 millisecond'
        WHERE name = ${name} AND holder = ${holder}::uuid`;
    } catch (error) {
      // It runs out by itself; the job is done either way.
      this.logger.warn(`Lease on ${name} not given back: ${(error as Error).message}`);
    }
  }
}
