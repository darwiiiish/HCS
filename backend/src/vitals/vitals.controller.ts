import { Body, Controller, Get, Param, ParseEnumPipe, Put } from '@nestjs/common';
import { Role, Vital } from '@prisma/client';
import { Roles } from '../core/decorators';
import { UpdateVitalDto } from './vital.dto';
import { VitalsService } from './vitals.service';

/** Admins set the four vitals' goals for the stable, and their sources. */
@Roles(Role.admin)
@Controller('admin/vitals')
export class AdminVitalsController {
  constructor(private readonly vitals: VitalsService) {}

  @Get()
  list() {
    return this.vitals.list();
  }

  @Put(':vital')
  update(
    @Param('vital', new ParseEnumPipe(Vital)) vital: Vital,
    @Body() body: UpdateVitalDto,
  ) {
    return this.vitals.update(vital, body);
  }
}

/**
 * The four vitals as the app shows them under the dashboard's rings: the
 * stable's goals and the sources behind them, in every app language. (The
 * goal a horse is measured against comes with its day, overrides and all.)
 */
@Controller('me/vitals')
export class MeVitalsController {
  constructor(private readonly vitals: VitalsService) {}

  @Get()
  list() {
    return this.vitals.list();
  }
}
