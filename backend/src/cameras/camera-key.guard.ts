import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Camera } from '@prisma/client';
import { Request } from 'express';
import { CamerasService } from './cameras.service';

export const CAMERA_KEY_HEADER = 'x-api-key';

/**
 * Lets the YOLO pipeline watching a camera in with that camera's key, in
 * place of a user's token. The camera is left on the request.
 */
@Injectable()
export class CameraKeyGuard implements CanActivate {
  constructor(private readonly cameras: CamerasService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const key = request.header(CAMERA_KEY_HEADER);
    const camera = key ? await this.cameras.byKey(key) : null;
    if (!camera) throw new UnauthorizedException('Invalid API key');
    (request as Request & { camera: Camera }).camera = camera;
    await this.cameras.touch(camera);
    return true;
  }
}

/** The camera [CameraKeyGuard] let in. */
export function cameraOf(request: Request): Camera {
  return (request as Request & { camera: Camera }).camera;
}
