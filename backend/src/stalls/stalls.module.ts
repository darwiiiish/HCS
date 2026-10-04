import { Module } from '@nestjs/common';
import { AdminStallsController } from './admin-stalls.controller';
import { StallsService } from './stalls.service';

@Module({
  controllers: [AdminStallsController],
  providers: [StallsService],
})
export class StallsModule {}
