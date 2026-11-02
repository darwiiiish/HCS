import { Module } from '@nestjs/common';
import { MediaModule } from '../media/media.module';
import { AdminCamerasController } from './admin-cameras.controller';
import { CameraKeyGuard } from './camera-key.guard';
import { CamerasService } from './cameras.service';
import { VisionCamerasController } from './vision-cameras.controller';

/**
 * The stall cameras: their RTSP addresses (pushed to the relay on every
 * change) and the keys their YOLO pipelines post with (CameraKeyGuard).
 */
@Module({
  imports: [MediaModule],
  controllers: [AdminCamerasController, VisionCamerasController],
  providers: [CamerasService, CameraKeyGuard],
  exports: [CamerasService, CameraKeyGuard],
})
export class CamerasModule {}
