import { ForbiddenException, Injectable } from '@nestjs/common';
import type { PermissionKey } from '@repo/core';
import { AdminAuditService } from './admin-audit.service';
import { AdminError, AdminErrorCode } from './admin-error';
import { AdminAuditAction, AdminAuditEntity } from './admin-audit-vocabulary';
import type { AdminPrincipal } from './admin-auth.service';
import { ADMIN_PASSWORD_CHANGE_OPERATIONS } from './admin.constants';

/** RBAC checks inside a service, for rules the route guard cannot see (ADM-8). */
@Injectable()
export class AdminAccessService {
  constructor(private readonly audit: AdminAuditService) {}

  can(principal: AdminPrincipal, permission: PermissionKey): boolean {
    return principal.permissions.includes(permission);
  }

  /** ADM-6: refuses with FORBIDDEN and writes `permission_denied`. */
  async require(principal: AdminPrincipal, permission: PermissionKey, operation: string): Promise<void> {
    if (this.can(principal, permission)) return;
    await this.deny(principal.id, [permission], operation);
  }

  /** ADM-20: an admin on a temporary password can only change it (also read `adminMe` and sign out). */
  assertPasswordChanged(principal: Pick<AdminPrincipal, 'mustChangePassword'>, operation: string): void {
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
    throw new ForbiddenException('Missing required permission');
  }
}
