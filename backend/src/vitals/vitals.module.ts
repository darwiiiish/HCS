import { Module } from '@nestjs/common';
import { AdminVitalsController, MeVitalsController } from './vitals.controller';
import { VitalsService } from './vitals.service';

/** The four vitals' goals and sources, as the stable sets them. */
@Module({
  controllers: [AdminVitalsController, MeVitalsController],
  providers: [VitalsService],
  exports: [VitalsService],
})
export class VitalsModule {}
