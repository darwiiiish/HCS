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
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { Roles } from '../common/decorators';
import {
  CreateCameraDto,
  CreateStallDto,
  UpdateCameraDto,
  UpdateStallDto,
} from './stall.dto';
import { StallsService } from './stalls.service';

@Roles(Role.admin)
@Controller('admin')
export class AdminStallsController {
  constructor(private readonly stalls: StallsService) {}

  @Get('stalls')
  list() {
    return this.stalls.list();
  }

  @Get('stalls/:id')
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.stalls.get(id);
  }

  @Post('stalls')
  create(@Body() body: CreateStallDto) {
    return this.stalls.create(body);
  }

  @Patch('stalls/:id')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() body: UpdateStallDto) {
    return this.stalls.update(id, body);
  }

  @Delete('stalls/:id')
  @HttpCode(204)
  async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    await this.stalls.remove(id);
  }

  @Post('cameras')
  createCamera(@Body() body: CreateCameraDto) {
    return this.stalls.createCamera(body);
  }

  @Patch('cameras/:id')
  updateCamera(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateCameraDto,
  ) {
    return this.stalls.updateCamera(id, body);
  }

  @Delete('cameras/:id')
  @HttpCode(204)
  async removeCamera(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    await this.stalls.removeCamera(id);
  }
}
