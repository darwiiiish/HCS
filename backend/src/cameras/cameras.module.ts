import { Module } from '@nestjs/common';
import { MediaModule } from '../media/media.module';
import { AdminCamerasController } from './admin-cameras.controller';
import { CameraKeyGuard } from './camera-key.guard';
import { CamerasService } from './cameras.service';

@Module({
  imports: [MediaModule],
  controllers: [AdminCamerasController],
  providers: [CamerasService, CameraKeyGuard],
  exports: [CamerasService, CameraKeyGuard],
})
export class CamerasModule {}
