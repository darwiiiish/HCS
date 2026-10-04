import { Role } from '@prisma/client';

/** Who a request or socket is acting as, read from the access token. */
export interface AuthUser {
  id: string;
  email: string;
  role: Role;
}

/** What the access token carries. */
export interface AccessTokenPayload {
  sub: string;
  email: string;
  role: Role;
}
