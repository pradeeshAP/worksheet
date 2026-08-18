import type { Permissions, Role, WorkVisibility } from "../common/domain-types";

/** The shape attached to `request.user` by the access-token JWT strategy. */
export interface AuthenticatedUser {
  id: string;
  employeeId: string;
  email: string;
  name: string;
  role: Role;
  status: string;
  permissions: Permissions;
  workVisibility: WorkVisibility;
  teamId: string | null;
}

export interface AccessTokenPayload {
  sub: string; // employee id
  email: string;
  role: Role;
}

export interface RefreshTokenPayload {
  sub: string; // employee id
  jti: string; // refresh token row id, so it can be looked up/rotated
}
