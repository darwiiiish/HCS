/**
 * Creates an admin account, so someone can sign in to the admin website of
 * a fresh deployment (every other account is created there). Built into the
 * API image:
 *
 *   docker compose run --rm api node dist/cli/create-admin.js
 *
 * It asks for the email, name and password, or reads ADMIN_EMAIL,
 * ADMIN_NAME and ADMIN_PASSWORD. An existing account is left alone, unless
 * --reset-password is given: then its password is replaced and it is made
 * an active admin (for getting back in after losing the password).
 */
import { PrismaClient, Role } from '@prisma/client';
import { createInterface } from 'node:readline';
import { hashPassword } from '../auth/passwords';
import { normaliseEmail } from '../core/email';
import { MIN_PASSWORD_LENGTH } from '../users/user.dto';

export interface AdminInput {
  email: string;
  password: string;
  fullName: string;
}

/** What happened, for the caller to report. */
export type AdminOutcome = 'created' | 'exists' | 'reset';

export async function createAdmin(
  prisma: PrismaClient,
  input: AdminInput,
  { resetPassword = false } = {},
): Promise<AdminOutcome> {
  const email = normaliseEmail(input.email);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error(`"${input.email}" is not an email address`);
  }
  if (input.password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`The password must be at least ${MIN_PASSWORD_LENGTH} characters`);
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing && !resetPassword) return 'exists';
  if (existing) {
    await prisma.$transaction([
      prisma.user.update({
        where: { id: existing.id },
        data: {
          passwordHash: await hashPassword(input.password),
          role: Role.admin,
          isActive: true,
        },
      }),
      // A new password ends every session signed in with the old one.
      prisma.refreshToken.updateMany({
        where: { userId: existing.id, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);
    return 'reset';
  }
  await prisma.user.create({
    data: {
      email,
      fullName: input.fullName.trim() || 'Stable Admin',
      role: Role.admin,
      passwordHash: await hashPassword(input.password),
    },
  });
  return 'created';
}

/** Asks [question] on the terminal; [hidden] does not echo the answer. */
function ask(question: string, hidden = false): Promise<string> {
  const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  if (hidden) {
    const write = (rl as unknown as { _writeToOutput: (s: string) => void })._writeToOutput;
    (rl as unknown as { _writeToOutput: (s: string) => void })._writeToOutput = (s) =>
      write.call(rl, s.startsWith(question) ? s : '');
  }
  return new Promise((resolve) =>
    rl.question(question, (answer) => {
      rl.close();
      if (hidden) process.stdout.write('\n');
      resolve(answer.trim());
    }),
  );
}

async function main(): Promise<void> {
  const resetPassword = process.argv.includes('--reset-password');
  const interactive = process.stdin.isTTY;
  const read = async (key: string, question: string, hidden = false) => {
    const value = process.env[key]?.trim();
    if (value) return value;
    if (!interactive) throw new Error(`Set ${key}, or run with a terminal (docker compose run -it)`);
    return ask(question, hidden);
  };

  const input: AdminInput = {
    email: await read('ADMIN_EMAIL', 'Email: '),
    fullName: resetPassword ? '' : await read('ADMIN_NAME', 'Full name: '),
    password: await read('ADMIN_PASSWORD', 'Password (at least 8 characters): ', true),
  };

  const prisma = new PrismaClient();
  try {
    const outcome = await createAdmin(prisma, input, { resetPassword });
    const email = normaliseEmail(input.email);
    console.log(
      {
        created: `Created admin ${email}. Sign in to the admin website with it.`,
        exists: `${email} already exists; nothing changed (add --reset-password to replace its password).`,
        reset: `Reset the password of ${email}; it is an active admin and its old sessions are signed out.`,
      }[outcome],
    );
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  main().catch((error: Error) => {
    console.error(error.message);
    process.exit(1);
  });
}
