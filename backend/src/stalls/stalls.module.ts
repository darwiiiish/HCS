import { Module } from '@nestjs/common';
import { AdminStallsController } from './admin-stalls.controller';
import { StallsService } from './stalls.service';

/** The stalls (what is painted on each door) and which horse stands in each. */
@Module({
  controllers: [AdminStallsController],
  providers: [StallsService],
})
export class StallsModule {}
