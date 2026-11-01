import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConversationSource, Language, Prisma, Role } from '@prisma/client';
import { hashPassword, verifyPassword } from '../auth/passwords';
import { TokenService } from '../auth/token.service';
import { normaliseEmail } from '../core/email';
import { conflictOnUnique } from '../core/prisma-errors';
import { PrismaService } from '../core/prisma.service';
import { RealtimeService } from '../realtime/realtime.service';
import { defaultLanguage, normaliseLanguages, sameLanguages } from './languages';
import {
  CreateUserDto,
  DELETED_KEPT_MS,
  toUserDto,
  UpdateUserDto,
  UserDto,
} from './user.dto';

const withHorseCount = { _count: { select: { horses: true } } } as const;
const EMAIL_TAKEN = 'A user with that email already exists';

/** Wrong passwords in a row before deleting the account is held back. */
export const DELETE_ATTEMPTS = 3;
/** How long deleting the account is held back after that. */
export const DELETE_LOCK_MS = 60 * 60 * 1000;

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tokens: TokenService,
    private readonly realtime: RealtimeService,
  ) {}

  async list(search?: string): Promise<UserDto[]> {
    const where: Prisma.UserWhereInput = search
      ? {
          OR: [
            { email: { contains: search, mode: 'insensitive' } },
            { fullName: { contains: search, mode: 'insensitive' } },
          ],
        }
      : {};
    const users = await this.prisma.user.findMany({
      where,
      include: withHorseCount,
      orderBy: { createdAt: 'desc' },
    });
    return users.map(toUserDto);
  }

  async get(id: string): Promise<UserDto> {
    const user = await this.prisma.user.findUnique({
      where: { id },
      include: withHorseCount,
    });
    if (!user) throw new NotFoundException('User not found');
    return toUserDto(user);
  }

  async create(body: CreateUserDto): Promise<UserDto> {
    const languages = normaliseLanguages(body.languages ?? [Language.en]);
    try {
      const user = await this.prisma.user.create({
        data: {
          email: normaliseEmail(body.email),
          fullName: body.fullName.trim(),
          role: body.role,
          plan: body.plan,
          passwordHash: await hashPassword(body.password),
          languages,
          language: defaultLanguage(languages),
        },
        include: withHorseCount,
      });
      this.realtime.adminChanged('users');
      return toUserDto(user);
    } catch (error) {
      conflictOnUnique(error, EMAIL_TAKEN);
    }
  }

  async update(id: string, body: UpdateUserDto, actingAdminId: string): Promise<UserDto> {
    if (id === actingAdminId && (body.isActive === false || body.role === 'member')) {
      throw new BadRequestException('You cannot deactivate or demote yourself');
    }
    const before = await this.prisma.user.findUnique({ where: { id } });
    if (!before) throw new NotFoundException('User not found');

    // The member keeps the language they picked if it is still allowed, and
    // is moved onto an allowed one if not.
    const languages = body.languages && normaliseLanguages(body.languages);
    const language =
      languages && !languages.includes(before.language)
        ? defaultLanguage(languages)
        : undefined;

    let user;
    try {
      user = await this.prisma.user.update({
        where: { id },
        data: {
          email: body.email ? normaliseEmail(body.email) : undefined,
          fullName: body.fullName?.trim(),
          role: body.role,
          plan: body.plan,
          isActive: body.isActive,
          // Reactivating an account the member deleted restores it.
          ...(body.isActive === true
            ? { deletedAt: null, deleteAttempts: 0, deleteLockedUntil: null }
            : {}),
          languages,
          language,
        },
        include: withHorseCount,
      });
    } catch (error) {
      conflictOnUnique(error, EMAIL_TAKEN);
    }

    if (before.isActive && !user.isActive) await this.endSessions(id);
    if (
      (languages && !sameLanguages(before.languages, languages)) ||
      user.plan !== before.plan
    ) {
      this.realtime.profileChanged(id);
    }
    this.realtime.adminChanged('users');
    return toUserDto(user);
  }

  /**
   * The member switches the app to [language], which must be one an admin
   * allows them.
   */
  async setLanguage(id: string, language: Language): Promise<UserDto> {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException('User not found');
    if (!user.languages.includes(language)) {
      throw new BadRequestException('That language is not available to you');
    }
    const updated = await this.prisma.user.update({
      where: { id },
      data: { language },
      include: withHorseCount,
    });
    this.realtime.adminChanged('users');
    return toUserDto(updated);
  }

  /** Sets a new password and signs the user out everywhere. */
  async resetPassword(id: string, password: string): Promise<void> {
    await this.get(id);
    await this.prisma.user.update({
      where: { id },
      data: { passwordHash: await hashPassword(password) },
    });
    await this.endSessions(id);
  }

  /**
   * Deletes the user for good; their horses stay, unassigned. A member who
   * had deleted their own account also loses their support chat, as the
   * app told them.
   */
  async remove(id: string, actingAdminId: string): Promise<void> {
    if (id === actingAdminId) {
      throw new BadRequestException('You cannot delete yourself');
    }
    const user = await this.get(id);
    await this.prisma.$transaction([
      ...(user.deletedAt
        ? [
            this.prisma.conversation.deleteMany({
              where: { userId: id, source: ConversationSource.app },
            }),
          ]
        : []),
      this.prisma.user.delete({ where: { id } }),
    ]);
    this.realtime.sessionRevoked(id);
    this.realtime.adminChanged('users');
    this.realtime.adminChanged('horses');
    if (user.deletedAt) this.realtime.adminChanged('conversations');
  }

  /**
   * Deletes for good, with their support chat, the accounts members deleted
   * from the app more than [DELETED_KEPT_MS] ago and no admin restored;
   * their horses stay, unassigned. How many.
   */
  async purgeDeleted(now = new Date()): Promise<number> {
    const due = await this.prisma.user.findMany({
      where: { deletedAt: { lte: new Date(now.getTime() - DELETED_KEPT_MS) } },
      select: { id: true },
    });
    for (const { id } of due) {
      await this.prisma.$transaction([
        this.prisma.conversation.deleteMany({
          where: { userId: id, source: ConversationSource.app },
        }),
        this.prisma.user.delete({ where: { id } }),
      ]);
    }
    if (due.length) {
      this.realtime.adminChanged('users');
      this.realtime.adminChanged('horses');
      this.realtime.adminChanged('conversations');
    }
    return due.length;
  }

  /**
   * The member deletes their own account from the app, confirming with
   * their password. The account is kept, deactivated and marked deleted,
   * with its horses and support chat, for [DELETED_KEPT_MS], so an admin
   * can restore it if the member asks, or delete it for good sooner; then
   * [purgeDeleted] deletes it. Until then they cannot sign in, and
   * every session and phone of theirs is signed out. Admins are deleted
   * from the admin website instead.
   *
   * Every [DELETE_ATTEMPTS]th wrong password in a row holds deleting back
   * for [DELETE_LOCK_MS], and the count starts again after.
   */
  async removeOwnAccount(id: string, password: string): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException('User not found');
    if (user.role !== Role.member) {
      throw new BadRequestException('Admins are deleted from the admin website');
    }
    if (user.deleteLockedUntil && user.deleteLockedUntil > new Date()) {
      throw deleteLocked(user.deleteLockedUntil);
    }
    if (!(await verifyPassword(user.passwordHash, password))) {
      // Counted, and the hold set, in one statement: guesses sent at once
      // wait their turn on the row, and those after the one that set the
      // hold find it and are not counted.
      const [counted] = await this.prisma.$queryRaw<
        { attempts: number; lockedUntil: Date | null }[]
      >`
        UPDATE users SET
          delete_attempts = CASE WHEN delete_attempts + 1 >= ${DELETE_ATTEMPTS}
            THEN 0 ELSE delete_attempts + 1 END,
          delete_locked_until = CASE WHEN delete_attempts + 1 >= ${DELETE_ATTEMPTS}
            THEN now() + ${DELETE_LOCK_MS}::int * interval '1 millisecond'
            ELSE delete_locked_until END
        WHERE id = ${id}::uuid
          AND (delete_locked_until IS NULL OR delete_locked_until <= now())
        RETURNING delete_attempts AS attempts, delete_locked_until AS "lockedUntil"`;
      if (!counted) {
        const held = await this.prisma.user.findUniqueOrThrow({ where: { id } });
        throw deleteLocked(held.deleteLockedUntil ?? new Date(Date.now() + DELETE_LOCK_MS));
      }
      if (counted.lockedUntil && counted.attempts === 0) {
        throw deleteLocked(counted.lockedUntil);
      }
      // 403, not 401: a wrong password must not read as a lost session.
      throw new ForbiddenException({
        statusCode: HttpStatus.FORBIDDEN,
        message: 'Wrong password',
        attemptsLeft: DELETE_ATTEMPTS - counted.attempts,
      });
    }
    await this.prisma.user.update({
      where: { id },
      data: {
        isActive: false,
        deletedAt: new Date(),
        deleteAttempts: 0,
        deleteLockedUntil: null,
      },
    });
    await this.endSessions(id);
    this.realtime.adminChanged('users');
  }

  private async endSessions(userId: string): Promise<void> {
    await this.tokens.revokeAll(userId);
    // Signed out on every phone, so none of them is notified any more.
    await this.prisma.pushDevice.deleteMany({ where: { userId } });
    this.realtime.sessionRevoked(userId);
  }
}

/** 429 while deleting the account is held back, saying until when. */
function deleteLocked(lockedUntil: Date): HttpException {
  return new HttpException(
    {
      statusCode: HttpStatus.TOO_MANY_REQUESTS,
      message: 'Too many wrong passwords; try again later',
      lockedUntil: lockedUntil.toISOString(),
      retryAfterSeconds: Math.max(1, Math.ceil((lockedUntil.getTime() - Date.now()) / 1000)),
    },
    HttpStatus.TOO_MANY_REQUESTS,
  );
}
