import { Injectable } from '@nestjs/common';
import { type PermissionKey, AdminErrorCode, Privilege } from '@repo/core';
import { AdminAuditService } from './admin-audit.service';
import { AdminError } from './admin.errors';
import { AdminAuditAction, AdminAuditEntity } from './admin-audit-vocabulary';
import type { StaffPrincipal } from '@core/auth/principals';
import { ADMIN_PASSWORD_CHANGE_OPERATIONS } from './admin.constants';

/**
 * RBAC checks the route guard cannot see (ADM-8): a permission that depends on an argument
 * (the sanction type, the queue item type, an appeal overturn). Call `require` from the
 * resolver or service so a refusal is audited exactly like a `PermissionsGuard` refusal (ADM-6).
 */
@Injectable()
export class AdminAccessService {
  constructor(private readonly audit: AdminAuditService) {}

  /** Same rule as `PermissionsGuard`: `SUPER_ADMIN` holds every permission. */
  can(principal: StaffPrincipal, permission: PermissionKey): boolean {
    return principal.privileges.includes(Privilege.SUPER_ADMIN) || principal.permissions.includes(permission);
  }

  /** ADM-6: refuses with FORBIDDEN and writes `permission_denied`. */
  async require(principal: StaffPrincipal, permission: PermissionKey, operation: string): Promise<void> {
    if (this.can(principal, permission)) return;
    await this.deny(principal.id, [permission], operation);
  }

  /** ADM-20: an admin on a temporary password can only change it (also read `adminMe` and sign out). */
  assertPasswordChanged(principal: Pick<StaffPrincipal, 'mustChangePassword'>, operation: string): void {
    if (principal.mustChangePassword && !ADMIN_PASSWORD_CHANGE_OPERATIONS.includes(operation)) {
      throw new AdminError(AdminErrorCode.PASSWORD_CHANGE_REQUIRED);
    }
  }

  async deny(adminId: string, required: string[], operation: string): Promise<never> {
    await this.audit.record({
      actorId: adminId,
      action: AdminAuditAction.PERMISSION_DENIED,
      entityType: AdminAuditEntity.ADMIN_ACCOUNT,
      entityId: adminId,
      after: { operation, required },
    });
    throw new AdminError(AdminErrorCode.PERMISSION_REQUIRED);
  }
}
