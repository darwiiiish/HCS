import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

/** Whether [error] is Postgres refusing a row that breaks a unique index. */
export function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}

/**
 * Rethrows [error], as a 409 with [message] when it is a unique-index
 * violation: the database is what decides a race between two writes.
 */
export function conflictOnUnique(error: unknown, message: string): never {
  if (isUniqueViolation(error)) throw new ConflictException(message);
  throw error;
}
