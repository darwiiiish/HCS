import { EventKind, Prisma } from '@prisma/client';

/** A horse event about to be stored. */
export type EventRow = Prisma.HorseEventCreateManyInput & { startedAt: Date };

/**
 * A posture lasts until the horse's next one, so an open posture (no
 * endedAt) is closed by whichever posture follows it — whether that one is
 * already stored or arrives in the same batch, and whichever arrives first.
 * Runs inside the transaction that stores [rows], and sets their endedAt.
 */
export async function chainPostures(
  tx: Prisma.TransactionClient,
  rows: EventRow[],
): Promise<void> {
  const postures = rows
    .filter((row) => row.kind === EventKind.posture)
    .sort((a, b) => a.startedAt.getTime() - b.startedAt.getTime());

  for (const [i, row] of postures.entries()) {
    if (row.externalId) {
      const seen = await tx.horseEvent.findUnique({
        where: { externalId: row.externalId },
      });
      if (seen) continue;
    }

    // Close the stored posture this one follows.
    await tx.horseEvent.updateMany({
      where: {
        horseId: row.horseId,
        kind: EventKind.posture,
        endedAt: null,
        startedAt: { lt: row.startedAt },
      },
      data: { endedAt: row.startedAt },
    });
    if (row.endedAt) continue;

    // And end this one where the next posture begins, if one is known.
    const nextInBatch = postures
      .slice(i + 1)
      .find((later) => later.horseId === row.horseId);
    const nextStored = await tx.horseEvent.findFirst({
      where: {
        horseId: row.horseId,
        kind: EventKind.posture,
        startedAt: { gt: row.startedAt },
      },
      orderBy: { startedAt: 'asc' },
    });
    const next = [nextInBatch?.startedAt, nextStored?.startedAt]
      .filter((at): at is Date => !!at)
      .sort((a, b) => a.getTime() - b.getTime())[0];
    if (next) row.endedAt = next;
  }
}
