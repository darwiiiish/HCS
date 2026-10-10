/**
 * Development: creates the first admin from SEED_ADMIN_* (see .env.example)
 * with `npm run seed`. On a server, use the command built into the image
 * instead (src/cli/create-admin.ts):
 *   docker compose run --rm api node dist/cli/create-admin.js
 * Running it again leaves an existing admin alone.
 */
import { PrismaClient } from '@prisma/client';
import 'dotenv/config';
import { createAdmin } from '../src/cli/create-admin';

async function main(): Promise<void> {
  const email = process.env.SEED_ADMIN_EMAIL;
  const password = process.env.SEED_ADMIN_PASSWORD;
  if (!email || !password) {
    throw new Error('Set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD');
  }
  const prisma = new PrismaClient();
  try {
    const outcome = await createAdmin(prisma, {
      email,
      password,
      fullName: process.env.SEED_ADMIN_NAME ?? '',
    });
    console.log(outcome === 'created' ? `Created admin ${email}` : `Admin ${email} already exists`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
