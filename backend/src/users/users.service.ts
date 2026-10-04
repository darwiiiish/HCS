import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { hashPassword } from '../auth/passwords';
import { TokenService } from '../auth/token.service';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeService } from '../realtime/realtime.service';
import {
  CreateUserDto,
  toUserDto,
  UpdateUserDto,
  UserDto,
} from './user.dto';

const withHorseCount = { _count: { select: { horses: true } } } as const;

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
    try {
      const user = await this.prisma.user.create({
        data: {
          email: normaliseEmail(body.email),
          fullName: body.fullName.trim(),
          role: body.role,
          passwordHash: await hashPassword(body.password),
        },
        include: withHorseCount,
      });
      this.realtime.adminChanged('users');
      return toUserDto(user);
    } catch (error) {
      throw translateUniqueEmail(error);
    }
  }

  async update(id: string, body: UpdateUserDto, actingAdminId: string): Promise<UserDto> {
    if (id === actingAdminId && (body.isActive === false || body.role === 'member')) {
      throw new BadRequestException('You cannot deactivate or demote yourself');
    }
    const before = await this.prisma.user.findUnique({ where: { id } });
    if (!before) throw new NotFoundException('User not found');

    let user;
    try {
      user = await this.prisma.user.update({
        where: { id },
        data: {
          email: body.email ? normaliseEmail(body.email) : undefined,
          fullName: body.fullName?.trim(),
          role: body.role,
          isActive: body.isActive,
        },
        include: withHorseCount,
      });
    } catch (error) {
      throw translateUniqueEmail(error);
    }

    if (before.isActive && !user.isActive) await this.endSessions(id);
    this.realtime.adminChanged('users');
    return toUserDto(user);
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

  private async endSessions(userId: string): Promise<void> {
    await this.tokens.revokeAll(userId);
    this.realtime.sessionRevoked(userId);
  }
}

function normaliseEmail(email: string): string {
  return email.trim().toLowerCase();
}

function translateUniqueEmail(error: unknown): unknown {
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  ) {
    return new ConflictException('A user with that email already exists');
  }
  return error;
}
