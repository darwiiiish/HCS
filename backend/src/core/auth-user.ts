import { Role } from '@prisma/client';
import { Request } from 'express';

/** Who a request or socket is acting as, read from the access token. */
export interface AuthUser {
  id: string;
  email: string;
  role: Role;
}

/** A request AccessGuard has let through: it names its user. */
export type AuthenticatedRequest = Request & { user: AuthUser };

/** What the access token carries. */
export interface AccessTokenPayload {
  sub: string;
  email: string;
  role: Role;
}
