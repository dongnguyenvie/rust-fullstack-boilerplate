import type { PermissionKey } from '@repo/core';
import type { StaffPrincipal } from './principals';

/**
 * Port (ENG-473): RBAC checks for staff (ADM-6, ADM-8, ADM-20). `PermissionsGuard` and the
 * resolvers whose permission depends on an argument use it; the admin module's
 * `AdminAccessService` implements it and binds the token.
 */
export interface StaffAccess {
  /** The role's set from `ROLE_PERMISSIONS`, as `PermissionsGuard` reads it. */
  can(principal: StaffPrincipal, permission: PermissionKey): boolean;
  /** Refuses with FORBIDDEN and audits `permission_denied` (ADM-6). */
  require(principal: StaffPrincipal, permission: PermissionKey, operation: string): Promise<void>;
  /** ADM-20: a temporary password allows only the password change. */
  assertPasswordChanged(principal: Pick<StaffPrincipal, 'mustChangePassword'>, operation: string): void;
  deny(adminId: string, required: string[], operation: string): Promise<never>;
}

export const STAFF_ACCESS = Symbol('STAFF_ACCESS');
