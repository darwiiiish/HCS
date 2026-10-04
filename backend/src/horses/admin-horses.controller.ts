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
  Query,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { Roles } from '../common/decorators';
import { CreateHorseDto, UpdateHorseDto } from './horse.dto';
import { HorsesService } from './horses.service';

@Roles(Role.admin)
@Controller('admin/horses')
export class AdminHorsesController {
  constructor(private readonly horses: HorsesService) {}

  @Get()
  list(
    @Query('ownerId') ownerId?: string,
    @Query('unassigned') unassigned?: string,
  ) {
    return this.horses.list({
      ownerId: ownerId || undefined,
      unassigned: unassigned === 'true',
    });
  }

  @Get(':id')
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.horses.get(id);
  }

  @Post()
  create(@Body() body: CreateHorseDto) {
    return this.horses.create(body);
  }

  @Patch(':id')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() body: UpdateHorseDto) {
    return this.horses.update(id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    await this.horses.remove(id);
  }
}
