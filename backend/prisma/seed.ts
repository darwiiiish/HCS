/**
 * Creates the first admin from SEED_ADMIN_* (see .env.example) so someone
 * can sign in to the admin website. Creates nothing else: users, stalls and
 * horses are added there. Running it again leaves an existing admin alone.
 */
import { hash } from '@node-rs/argon2';
import { PrismaClient, Role } from '@prisma/client';
import 'dotenv/config';

async function main(): Promise<void> {
  const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD;
  const fullName = process.env.SEED_ADMIN_NAME?.trim() || 'Stable Admin';
  if (!email || !password) {
    throw new Error('Set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD');
  }
  if (password.length < 8) {
    throw new Error('SEED_ADMIN_PASSWORD must be at least 8 characters');
  }

  const prisma = new PrismaClient();
  try {
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      console.log(`Admin ${email} already exists`);
      return;
    }
    await prisma.user.create({
      data: {
        email,
        fullName,
        role: Role.admin,
        passwordHash: await hash(password),
      },
    });
    console.log(`Created admin ${email}`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
