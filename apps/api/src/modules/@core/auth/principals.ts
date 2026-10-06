import type { PermissionKey, RoleName } from '@repo/core';

/** `req.user` on a `@MemberGuard()` route: a member access token with a live session (ACC-30, ACC-36). */
export interface MemberPrincipal {
  id: string;
  sessionId: string;
}

/** `req.user` on a `@PoliciesGuard()` route: an admin account; `PermissionsGuard` fills `permissions`. */
export interface StaffPrincipal {
  id: string;
  email: string;
  role: RoleName;
  sessionId: string;
  permissions: PermissionKey[];
  privileges: number[];
  roleIds: string[];
  /** Temporary password still in use: only `ADMIN_PASSWORD_CHANGE_OPERATIONS` are allowed (ADM-20). */
  mustChangePassword: boolean;
}
