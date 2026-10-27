/**
 * Sends a member's phones one of the notifications HCS sends, now, about
 * their horse, to see it arrive (with the app open, in the background, or
 * closed). Built into the API image:
 *
 *   docker compose exec api node dist/cli/push-test.js owner@example.com hydration
 *
 * The kind is hydration, nutrition, activity, care, report, or all for the
 * five one after another. --horse "Name" picks one of several horses. Each
 * run picks one of the wordings at random; --variant 0-4 picks one. It
 * records nothing, so the real notifications still come when they happen.
 */
import { ConfigService } from '@nestjs/config';
import { PrismaClient } from '@prisma/client';
import { AppConfig } from '../core/app-config';
import { ClubClock } from '../core/club-clock';
import { normaliseEmail } from '../core/email';
import { VitalName } from '../days/day-summary';
import { PushText, reportReadyText, VARIANTS, vitalFullText } from '../push/push-text';
import { FcmPushTransport } from '../push/push-transport';

const VITALS: VitalName[] = ['hydration', 'nutrition', 'activity', 'care'];
const KINDS = [...VITALS, 'report', 'all'] as const;
type Kind = (typeof KINDS)[number];

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const horseAt = args.indexOf('--horse');
  const horseName = horseAt >= 0 ? args.splice(horseAt, 2)[1] : undefined;
  const variantAt = args.indexOf('--variant');
  const chosen = variantAt >= 0 ? Number(args.splice(variantAt, 2)[1]) : undefined;
  if (chosen !== undefined && !(chosen >= 0 && chosen < VARIANTS)) {
    throw new Error(`--variant is 0 to ${VARIANTS - 1}`);
  }
  const variant = () => chosen ?? Math.floor(Math.random() * VARIANTS);
  const [email, kind = 'all'] = args as [string?, string?];
  if (!email || !KINDS.includes(kind as Kind)) {
    throw new Error(
      `Usage: push-test.js <member email> [${KINDS.join('|')}] [--horse "Name"] [--variant 0-${VARIANTS - 1}]`,
    );
  }

  const config = new AppConfig(new ConfigService());
  const credentials = config.firebaseCredentials;
  if (!credentials) {
    throw new Error('FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY are not set');
  }
  const clock = new ClubClock(config);
  const prisma = new PrismaClient();
  const transport = new FcmPushTransport(credentials);
  try {
    const user = await prisma.user.findUnique({
      where: { email: normaliseEmail(email) },
      include: { pushDevices: true, horses: { orderBy: { name: 'asc' } } },
    });
    if (!user) throw new Error(`No member ${email}`);
    if (!user.pushDevices.length) {
      throw new Error(
        `${email} has no phone to notify: sign in to the app on the phone and allow notifications`,
      );
    }
    const horse = horseName
      ? user.horses.find((h) => h.name.toLowerCase() === horseName.toLowerCase())
      : user.horses[0];
    if (!horse) throw new Error(`${email} has no horse${horseName ? ` called ${horseName}` : ''}`);

    const today = clock.day().date;
    const yesterday = clock.yesterday().date;
    const pushes: { text: PushText; data: Record<string, string> }[] = [];
    for (const vital of VITALS) {
      if (kind === vital || kind === 'all') {
        pushes.push({
          text: vitalFullText(vital, horse.name, user.language, variant()),
          data: { type: 'vital', vital, horseId: horse.id, date: today },
        });
      }
    }
    if (kind === 'report' || kind === 'all') {
      pushes.push({
        text: reportReadyText(horse.name, yesterday, user.language, variant()),
        data: { type: 'report', horseId: horse.id, date: yesterday },
      });
    }

    const tokens = user.pushDevices.map((d) => d.token);
    // The horse's face beside each, as the real ones have it.
    const api = config.publicApiUrl;
    const image = api ? `${api}/faces/${horse.coatPreset}.jpg` : undefined;
    for (const { text, data } of pushes) {
      const { sent, gone } = await transport.send({
        ...text,
        tokens,
        data: { ...data, coat: horse.coatPreset },
        image,
      });
      console.log(`${data.vital ?? data.type}: "${text.title}" sent to ${sent} of ${tokens.length} phone(s)`);
      if (gone.length) {
        await prisma.pushDevice.deleteMany({ where: { token: { in: gone } } });
        console.log(`  ${gone.length} phone(s) no longer reachable, forgotten`);
      }
      // A moment apart, so the phone shows each one rather than only the last.
      await new Promise((resolve) => setTimeout(resolve, 1500));
    }
  } finally {
    await transport.close();
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  main().catch((error: Error) => {
    console.error(error.message);
    process.exit(1);
  });
}
