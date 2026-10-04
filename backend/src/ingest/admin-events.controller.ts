import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { Roles } from '../common/decorators';
import { ParseDatePipe } from '../common/parse-date.pipe';
import { CreateEventDto } from './event.dto';
import { EventsService } from './events.service';

@Roles(Role.admin)
@Controller('admin')
export class AdminEventsController {
  constructor(private readonly events: EventsService) {}

  @Get('horses/:id/events')
  list(
    @Param('id', ParseUUIDPipe) id: string,
    @Query('date', ParseDatePipe) date?: string,
  ) {
    return this.events.listForDay(id, date);
  }

  @Post('horses/:id/events')
  record(@Param('id', ParseUUIDPipe) id: string, @Body() body: CreateEventDto) {
    return this.events.record(id, body);
  }

  @Delete('events/:id')
  @HttpCode(204)
  async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    await this.events.remove(id);
  }
}
