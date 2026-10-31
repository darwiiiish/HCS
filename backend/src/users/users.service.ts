import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { ConversationSource, Language, Prisma, Role } from '@prisma/client';
import { hashPassword, verifyPassword } from '../auth/passwords';
import { TokenService } from '../auth/token.service';
import { normaliseEmail } from '../core/email';
import { conflictOnUnique } from '../core/prisma-errors';
import { PrismaService } from '../core/prisma.service';
import { RealtimeService } from '../realtime/realtime.service';
import { defaultLanguage, normaliseLanguages, sameLanguages } from './languages';
import { CreateUserDto, toUserDto, UpdateUserDto, UserDto } from './user.dto';

const withHorseCount = { _count: { select: { horses: true } } } as const;
const EMAIL_TAKEN = 'A user with that email already exists';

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

  /** Deletes the user; their horses stay, unassigned. */
  async remove(id: string, actingAdminId: string): Promise<void> {
    if (id === actingAdminId) {
      throw new BadRequestException('You cannot delete yourself');
    }
    await this.get(id);
    await this.prisma.user.delete({ where: { id } });
    this.realtime.sessionRevoked(id);
    this.realtime.adminChanged('users');
    this.realtime.adminChanged('horses');
  }

  /**
   * The member deletes their own account from the app, confirming with
   * their password: the account, its sessions and phones, and their support
   * chat go; their horses stay, unassigned, as when an admin deletes them.
   * Admins are deleted from the admin website instead.
   */
  async removeOwnAccount(id: string, password: string): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException('User not found');
    if (user.role !== Role.member) {
      throw new BadRequestException('Admins are deleted from the admin website');
    }
    // 403, not 401: a wrong password must not read as a lost session.
    if (!(await verifyPassword(user.passwordHash, password))) {
      throw new ForbiddenException('Wrong password');
    }
    await this.prisma.$transaction([
      this.prisma.conversation.deleteMany({
        where: { userId: id, source: ConversationSource.app },
      }),
      this.prisma.user.delete({ where: { id } }),
    ]);
    this.realtime.sessionRevoked(id);
    this.realtime.adminChanged('users');
    this.realtime.adminChanged('horses');
    this.realtime.adminChanged('conversations');
  }

  private async endSessions(userId: string): Promise<void> {
    await this.tokens.revokeAll(userId);
    // Signed out on every phone, so none of them is notified any more.
    await this.prisma.pushDevice.deleteMany({ where: { userId } });
    this.realtime.sessionRevoked(userId);
  }
}
