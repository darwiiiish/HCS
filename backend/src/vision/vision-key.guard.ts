import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Request } from 'express';
import { VisionSourcesService } from './vision-sources.service';

export const VISION_KEY_HEADER = 'x-api-key';

/**
 * Lets a YOLO pipeline in with its API key, in place of a user's token.
 * The source is left on the request as `visionSource`.
 */
@Injectable()
export class VisionKeyGuard implements CanActivate {
  constructor(private readonly sources: VisionSourcesService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const key = request.header(VISION_KEY_HEADER);
    const source = key ? await this.sources.authenticate(key) : null;
    if (!source) throw new UnauthorizedException('Invalid API key');
    (request as Request & { visionSource: unknown }).visionSource = source;
    await this.sources.touch(source);
    return true;
  }
}
