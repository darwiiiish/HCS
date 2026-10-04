import { Module } from '@nestjs/common';
import { AdminHorsesController } from './admin-horses.controller';
import { HorsesService } from './horses.service';

@Module({
  controllers: [AdminHorsesController],
  providers: [HorsesService],
  exports: [HorsesService],
})
export class HorsesModule {}
