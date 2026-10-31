import { Module } from '@nestjs/common';
import { VlmController } from './vlm.controller';
import { VlmService } from './vlm.service';

/**
 * The VLM check: an admin tests whether a vision-language model (Claude)
 * reads a stall camera's frame right, next to what YOLO reports.
 */
@Module({
  controllers: [VlmController],
  providers: [VlmService],
})
export class VlmModule {}
