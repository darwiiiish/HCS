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
import { AuthUser } from '../common/auth-user';
import { CurrentUser, Roles } from '../common/decorators';
import { ParseDatePipe } from '../common/parse-date.pipe';
import { DaysService } from '../days/days.service';
import { HorsesService } from '../horses/horses.service';
import { UpdateReportDto } from './report.dto';
import { ReportsService } from './reports.service';

@Roles(Role.admin)
@Controller('admin')
export class AdminReportsController {
  constructor(
    private readonly reports: ReportsService,
    private readonly horses: HorsesService,
    private readonly days: DaysService,
  ) {}

  @Get('horses/:id/day')
  async day(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() admin: AuthUser,
    @Query('date', ParseDatePipe) date?: string,
  ) {
    const horse = await this.horses.readableBy(id, admin);
    return (await this.days.summary(horse, date)).day;
  }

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
