import { Injectable } from '@nestjs/common';
import { PrismaService } from './prisma.service';

/**
 * Keeps a scheduled job to one copy of the API. With several copies
 * (`docker compose up --scale api=3`) every copy's timers fire; a Postgres
 * advisory lock lets the first through and the others skip, with nothing
 * extra to run. The lock belongs to a transaction, so it is released even
 * if the copy holding it dies.
 */
@Injectable()
export class JobLock {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Runs [job] unless another copy is running [name]; true if it ran.
   *
   * [holdMs] keeps the lock at least that long, so copies whose timers fire
   * a moment later still find it taken instead of running the job again.
   * [timeoutMs] is the longest the job may take.
   */
  async run(
    name: string,
    job: () => Promise<void>,
    { holdMs = 0, timeoutMs = 60_000 }: { holdMs?: number; timeoutMs?: number } = {},
  ): Promise<boolean> {
    const started = Date.now();
    return this.prisma.$transaction(
      async (tx) => {
        const [{ locked }] = await tx.$queryRaw<{ locked: boolean }[]>`
          SELECT pg_try_advisory_xact_lock(hashtext(${name})) AS locked`;
        if (!locked) return false;
        await job();
        const rest = holdMs - (Date.now() - started);
        if (rest > 0) await new Promise((resolve) => setTimeout(resolve, rest));
        return true;
      },
      { maxWait: 10_000, timeout: timeoutMs + holdMs },
    );
  }
}
