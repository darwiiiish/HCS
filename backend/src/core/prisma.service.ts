import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

/**
 * Connections each copy of the API keeps to the database. Prisma's own
 * default follows the CPUs (3 on a small server), which the scheduled jobs
 * and requests together ran through; Postgres allows 100 in all.
 */
const DEFAULT_POOL = 10;

/** [url] with a pool of DATABASE_POOL_SIZE (or [DEFAULT_POOL]), unless it sets one. */
export function withPool(url: string | undefined, size = process.env.DATABASE_POOL_SIZE): string | undefined {
  if (!url || /[?&]connection_limit=/.test(url)) return url;
  const pool = Number(size) > 0 ? Number(size) : DEFAULT_POOL;
  return `${url}${url.includes('?') ? '&' : '?'}connection_limit=${pool}`;
}

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  constructor() {
    super({ datasourceUrl: withPool(process.env.DATABASE_URL) });
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
