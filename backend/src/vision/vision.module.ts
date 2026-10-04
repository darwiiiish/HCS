import { Module } from '@nestjs/common';
import { AdminVisionController } from './admin-vision.controller';
import { VisionKeyGuard } from './vision-key.guard';
import { VisionSourcesService } from './vision-sources.service';

@Module({
  controllers: [AdminVisionController],
  providers: [VisionSourcesService, VisionKeyGuard],
  exports: [VisionSourcesService, VisionKeyGuard],
})
export class VisionModule {}
