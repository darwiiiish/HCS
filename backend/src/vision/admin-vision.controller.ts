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
  CreateVisionSourceDto,
  UpdateVisionSourceDto,
  VisionSourcesService,
} from './vision-sources.service';

@Roles(Role.admin)
@Controller('admin/vision-sources')
export class AdminVisionController {
  constructor(private readonly sources: VisionSourcesService) {}

  @Get()
  list() {
    return this.sources.list();
  }

  @Post()
  create(@Body() body: CreateVisionSourceDto) {
    return this.sources.create(body);
  }

  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateVisionSourceDto,
  ) {
    return this.sources.update(id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    await this.sources.remove(id);
  }
}
