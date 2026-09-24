import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { PermissionKey } from '@repo/core';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import { PoliciesGuard } from '@core/guards/policies.guard';
import { ClientMetaParam } from '../auth/decorators/client-meta.decorator';
import type { ClientMeta } from '../auth/services/session.service';
import { AdminAccountsService } from './admin-accounts.service';
import type { AdminPrincipal } from './admin-auth.service';
import { AdminAccountOutput, CreateAdminAccountInput, CreateAdminAccountPayload, SetAdminRoleInput } from './dtos/admin-accounts.dto';

/** Admin management: `admin:write` (the `admin` role) only (ADM-3). */
@Resolver()
export class AdminAccountsResolver {
  constructor(private readonly accounts: AdminAccountsService) {}

  @PoliciesGuard({ permissions: [PermissionKey.ADMIN_WRITE] })
  @Query(() => [AdminAccountOutput])
  adminAccounts() {
    return this.accounts.list();
  }

  @PoliciesGuard({ permissions: [PermissionKey.ADMIN_WRITE] })
  @Mutation(() => CreateAdminAccountPayload)
  createAdminAccount(
    @Args('input') input: CreateAdminAccountInput,
    @CurrentUser() admin: AdminPrincipal,
    @ClientMetaParam() meta: ClientMeta,
  ) {
    return this.accounts.create(admin, input.email, input.role, meta);
  }

  @PoliciesGuard({ permissions: [PermissionKey.ADMIN_WRITE] })
  @Mutation(() => AdminAccountOutput)
  setAdminRole(@Args('input') input: SetAdminRoleInput, @CurrentUser() admin: AdminPrincipal, @ClientMetaParam() meta: ClientMeta) {
    return this.accounts.setRole(admin, input.adminId, input.role, meta);
  }

  @PoliciesGuard({ permissions: [PermissionKey.ADMIN_WRITE] })
  @Mutation(() => AdminAccountOutput)
  disableAdminAccount(@Args('adminId') adminId: string, @CurrentUser() admin: AdminPrincipal, @ClientMetaParam() meta: ClientMeta) {
    return this.accounts.disable(admin, adminId, meta);
  }

  @PoliciesGuard({ permissions: [PermissionKey.ADMIN_WRITE] })
  @Mutation(() => AdminAccountOutput)
  enableAdminAccount(@Args('adminId') adminId: string, @CurrentUser() admin: AdminPrincipal, @ClientMetaParam() meta: ClientMeta) {
    return this.accounts.enable(admin, adminId, meta);
  }

  @PoliciesGuard({ permissions: [PermissionKey.ADMIN_WRITE] })
  @Mutation(() => AdminAccountOutput)
  resetAdminTotp(@Args('adminId') adminId: string, @CurrentUser() admin: AdminPrincipal, @ClientMetaParam() meta: ClientMeta) {
    return this.accounts.resetTotp(admin, adminId, meta);
  }
}
