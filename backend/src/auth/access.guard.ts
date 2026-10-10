import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '@prisma/client';
import { Request } from 'express';
import { AuthenticatedRequest } from '../core/auth-user';
import { IS_PUBLIC, ROLES } from '../core/decorators';
import { TokenService } from './token.service';

/**
 * Applied to every route. Checks the bearer token, then re-reads the user so
 * a deactivation or a role change takes effect on the very next request,
 * not when the access token runs out. @Public() opts a route out; @Roles()
 * narrows it.
 */
@Injectable()
export class AccessGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly tokens: TokenService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets)) {
      return true;
    }

    const request = context.switchToHttp().getRequest<Request>();
    const [scheme, token] = (request.headers.authorization ?? '').split(' ');
    if (scheme !== 'Bearer' || !token) throw new UnauthorizedException();

    const user = await this.tokens.authenticate(token);
    if (!user) throw new UnauthorizedException();
    (request as AuthenticatedRequest).user = user;

    const roles = this.reflector.getAllAndOverride<Role[]>(ROLES, targets);
    if (roles?.length && !roles.includes(user.role)) {
      throw new ForbiddenException();
    }
    return true;
  }
}
