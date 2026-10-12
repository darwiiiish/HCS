import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { AuthUser } from '../core/auth-user';
import { CurrentUser, Roles } from '../core/decorators';
import { MediaService } from '../media/media.service';
import { CreateCameraDto, SetZonesDto, UpdateCameraDto } from './camera.dto';
import { CamerasService } from './cameras.service';

@Roles(Role.admin)
@Controller('admin/cameras')
export class AdminCamerasController {
  constructor(
    private readonly cameras: CamerasService,
    private readonly media: MediaService,
  ) {}

  @Post()
  create(@Body() body: CreateCameraDto) {
    return this.cameras.create(body);
  }

  @Patch(':id')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() body: UpdateCameraDto) {
    return this.cameras.update(id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    await this.cameras.remove(id);
  }

  /** The feeder and waterer in the camera's picture, for its pipeline. */
  @Put(':id/zones')
  setZones(@Param('id', ParseUUIDPipe) id: string, @Body() body: SetZonesDto) {
    return this.cameras.setZones(id, body);
  }

  /** A new key for the YOLO pipeline watching this camera; shown once. */
  @Post(':id/key')
  issueKey(@Param('id', ParseUUIDPipe) id: string) {
    return this.cameras.issueKey(id);
  }

  @Delete(':id/key')
  revokeKey(@Param('id', ParseUUIDPipe) id: string) {
    return this.cameras.revokeKey(id);
  }

  /** A ticket to preview the camera's live feed through the relay. */
  @Get(':id/stream')
  async stream(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() admin: AuthUser) {
    const camera = await this.cameras.get(id);
    return this.media.ticket(camera, admin);
  }
}
