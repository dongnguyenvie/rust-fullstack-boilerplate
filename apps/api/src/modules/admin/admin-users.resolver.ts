import { Args, Query, Resolver } from '@nestjs/graphql';
import { PermissionKey } from '@repo/core';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import { PoliciesGuard } from '@core/guards/policies.guard';
import { AdminAuditLogService } from './services/admin-audit-log.service';
import type { StaffPrincipal } from '@core/auth/principals';
import { AdminUsersService } from './services/admin-users.service';
import { AdminAuditLogInput } from './dtos/admin-audit-log.input';
import { AdminAuditLogOutput } from './dtos/admin-audit-log.output';
import { AdminUserInput } from './dtos/admin-user.input';
import { AdminUserOutput } from './dtos/admin-user.output';
import { AdminUsersInput } from './dtos/admin-users.input';
import { AdminUsersOutput } from './dtos/admin-users.output';

@Resolver()
export class AdminUsersResolver {
  constructor(
    private readonly users: AdminUsersService,
    private readonly auditLogs: AdminAuditLogService,
  ) {}

  @PoliciesGuard({ permissions: [PermissionKey.USER_READ] })
  @Query(() => AdminUsersOutput)
  adminUsers(@Args('input') input: AdminUsersInput, @CurrentUser() admin: StaffPrincipal) {
    return this.users.search(admin, input);
  }

  @PoliciesGuard({ permissions: [PermissionKey.USER_READ] })
  @Query(() => AdminUserOutput)
  async adminUser(
    @Args('input') input: AdminUserInput,
    @CurrentUser() admin: StaffPrincipal,
  ): Promise<AdminUserOutput> {
    return { user: await this.users.detail(admin, input.id) };
  }

  @PoliciesGuard({ permissions: [PermissionKey.AUDIT_READ] })
  @Query(() => AdminAuditLogOutput)
  adminAuditLog(@Args('input') input: AdminAuditLogInput) {
    return this.auditLogs.query(input);
  }
}
