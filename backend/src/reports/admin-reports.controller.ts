import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { AuthUser } from '../core/auth-user';
import { CurrentUser, Roles } from '../core/decorators';
import { ParseDatePipe } from '../core/parse-date.pipe';
import { HorsesService } from '../horses/horses.service';
import { UpdateReportDto } from './report.dto';
import { ReportsService } from './reports.service';

@Roles(Role.admin)
@Controller('admin')
export class AdminReportsController {
  constructor(
    private readonly reports: ReportsService,
    private readonly horses: HorsesService,
  ) {}

  @Get('horses/:id/reports')
  async list(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() admin: AuthUser,
    @Query('from', ParseDatePipe) from?: string,
    @Query('to', ParseDatePipe) to?: string,
  ) {
    const horse = await this.horses.readableBy(id, admin);
    return this.reports.folio(horse, { from, to });
  }

  @Post('horses/:id/reports/:date/regenerate')
  regenerate(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('date', ParseDatePipe) date: string,
  ) {
    return this.reports.regenerate(id, date);
  }

  @Patch('reports/:id')
  edit(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateReportDto,
    @CurrentUser() admin: AuthUser,
  ) {
    return this.reports.edit(id, body, admin.id);
  }
}
