import { Args, Query, Resolver } from '@nestjs/graphql';
import { PermissionKey } from '@repo/core';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import { PoliciesGuard } from '@core/guards/policies.guard';
import { AdminAuditLogService } from './admin-audit-log.service';
import type { AdminPrincipal } from './admin-auth.service';
import { AdminUsersService } from './admin-users.service';
import { AuditLogFilterInput, AuditLogPage } from './dtos/admin-audit.dto';
import { AdminUserDetail, AdminUsersFilterInput, AdminUsersPage } from './dtos/admin-users.dto';

@Resolver()
export class AdminUsersResolver {
  constructor(
    private readonly users: AdminUsersService,
    private readonly auditLogs: AdminAuditLogService,
  ) {}

  @PoliciesGuard({ permissions: [PermissionKey.USER_READ] })
  @Query(() => AdminUsersPage)
  adminUsers(@Args('filter', { type: () => AdminUsersFilterInput, nullable: true }) filter: AdminUsersFilterInput | undefined, @CurrentUser() admin: AdminPrincipal) {
    return this.users.search(admin, filter ?? Object.assign(new AdminUsersFilterInput(), {}));
  }

  @PoliciesGuard({ permissions: [PermissionKey.USER_READ] })
  @Query(() => AdminUserDetail)
  adminUser(@Args('id') id: string, @CurrentUser() admin: AdminPrincipal) {
    return this.users.detail(admin, id);
  }

  @PoliciesGuard({ permissions: [PermissionKey.AUDIT_READ] })
  @Query(() => AuditLogPage)
  auditLog(@Args('filter', { nullable: true }) filter?: AuditLogFilterInput) {
    return this.auditLogs.query(filter ?? Object.assign(new AuditLogFilterInput(), {}));
  }
}
