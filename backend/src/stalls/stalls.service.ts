import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeService } from '../realtime/realtime.service';
import {
  CreateCameraDto,
  CreateStallDto,
  UpdateCameraDto,
  UpdateStallDto,
} from './stall.dto';

const stallView = {
  horse: {
    select: {
      id: true,
      name: true,
      owner: { select: { id: true, fullName: true } },
    },
  },
  cameras: { orderBy: { name: 'asc' } },
} satisfies Prisma.StallInclude;

@Injectable()
export class StallsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeService,
  ) {}

  list() {
    return this.prisma.stall.findMany({
      include: stallView,
      orderBy: { code: 'asc' },
    });
  }

  async get(id: string) {
    const stall = await this.prisma.stall.findUnique({
      where: { id },
      include: stallView,
    });
    if (!stall) throw new NotFoundException('Stall not found');
    return stall;
  }

  async create(body: CreateStallDto) {
    const stall = await this.prisma.stall
      .create({
        data: { code: body.code.trim(), label: body.label?.trim() || null },
        include: stallView,
      })
      .catch(uniqueCode);
    this.realtime.adminChanged('stalls');
    return stall;
  }

  async update(id: string, body: UpdateStallDto) {
    const before = await this.get(id);
    const stall = await this.prisma.stall
      .update({
        where: { id },
        data: {
          code: body.code?.trim(),
          label: body.label === null ? null : body.label?.trim(),
        },
        include: stallView,
      })
      .catch(uniqueCode);
    this.realtime.adminChanged('stalls');
    // The member sees the stall code on their horse's card.
    if (before.code !== stall.code) {
      this.realtime.stableChanged(stall.horse?.owner?.id);
    }
    return stall;
  }

  /** Only an empty stall can go; move its horse out first. */
  async remove(id: string): Promise<void> {
    const stall = await this.get(id);
    if (stall.horse) {
      throw new ConflictException(
        `Stall ${stall.code} still holds ${stall.horse.name}; move the horse first`,
      );
    }
    await this.prisma.stall.delete({ where: { id } });
    this.realtime.adminChanged('stalls');
  }

  async createCamera(body: CreateCameraDto) {
    await this.get(body.stallId);
    const camera = await this.prisma.camera.create({
      data: {
        stallId: body.stallId,
        name: body.name.trim(),
        streamUrl: body.streamUrl || null,
      },
    });
    this.realtime.adminChanged('cameras');
    return camera;
  }

  async updateCamera(id: string, body: UpdateCameraDto) {
    await this.camera(id);
    if (body.stallId) await this.get(body.stallId);
    const camera = await this.prisma.camera.update({
      where: { id },
      data: {
        stallId: body.stallId,
        name: body.name?.trim(),
        streamUrl: body.streamUrl === null ? null : body.streamUrl,
      },
    });
    this.realtime.adminChanged('cameras');
    return camera;
  }

  async removeCamera(id: string): Promise<void> {
    await this.camera(id);
    await this.prisma.camera.delete({ where: { id } });
    this.realtime.adminChanged('cameras');
  }

  private async camera(id: string) {
    const camera = await this.prisma.camera.findUnique({ where: { id } });
    if (!camera) throw new NotFoundException('Camera not found');
    return camera;
  }
}

function uniqueCode(error: unknown): never {
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  ) {
    throw new ConflictException('A stall with that code already exists');
  }
  throw error;
}
