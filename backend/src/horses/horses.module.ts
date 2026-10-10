import { Module } from '@nestjs/common';
import { AdminHorsesController } from './admin-horses.controller';
import { HorsesService } from './horses.service';

/**
 * The horses: details, coat, targets, owner, and stall moves (each move is
 * kept as a stay, so detections are credited to whoever was in the stall).
 */
@Module({
  controllers: [AdminHorsesController],
  providers: [HorsesService],
  exports: [HorsesService],
})
export class HorsesModule {}
