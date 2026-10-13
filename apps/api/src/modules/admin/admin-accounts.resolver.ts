import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { PermissionKey } from '@repo/core';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import { PoliciesGuard } from '@core/guards/policies.guard';
import { ClientMetaParam } from '@modules/auth/decorators/client-meta.decorator';
import type { ClientMeta } from '@modules/auth/services/session.service';
import { AdminAccountsService } from './services/admin-accounts.service';
import type { StaffPrincipal } from '@core/auth/principals';
import { AdminAccountsOutput } from './dtos/admin-accounts.output';
import { AdminCreateAccountInput } from './dtos/admin-create-account.input';
import { AdminCreateAccountOutput } from './dtos/admin-create-account.output';
import { AdminDisableAccountInput } from './dtos/admin-disable-account.input';
import { AdminDisableAccountOutput } from './dtos/admin-disable-account.output';
import { AdminEnableAccountInput } from './dtos/admin-enable-account.input';
import { AdminEnableAccountOutput } from './dtos/admin-enable-account.output';
import { AdminResetTotpInput } from './dtos/admin-reset-totp.input';
import { AdminResetTotpOutput } from './dtos/admin-reset-totp.output';
import { AdminSetAccountRoleInput } from './dtos/admin-set-account-role.input';
import { AdminSetAccountRoleOutput } from './dtos/admin-set-account-role.output';

/** Admin management: `admin:write` (the `admin` role) only (ADM-3). */
@Resolver()
export class AdminAccountsResolver {
  constructor(private readonly accounts: AdminAccountsService) {}

  @PoliciesGuard({ permissions: [PermissionKey.ADMIN_WRITE] })
  @Query(() => AdminAccountsOutput)
  async adminAccounts(): Promise<AdminAccountsOutput> {
    return { accounts: await this.accounts.list() };
  }

  @PoliciesGuard({ permissions: [PermissionKey.ADMIN_WRITE] })
  @Mutation(() => AdminCreateAccountOutput)
  adminCreateAccount(
    @Args('input') input: AdminCreateAccountInput,
    @CurrentUser() admin: StaffPrincipal,
    @ClientMetaParam() meta: ClientMeta,
  ) {
    return this.accounts.create(admin, input.email, input.role, meta);
  }

  @PoliciesGuard({ permissions: [PermissionKey.ADMIN_WRITE] })
  @Mutation(() => AdminSetAccountRoleOutput)
  async adminSetAccountRole(
    @Args('input') input: AdminSetAccountRoleInput,
    @CurrentUser() admin: StaffPrincipal,
    @ClientMetaParam() meta: ClientMeta,
  ): Promise<AdminSetAccountRoleOutput> {
    return { account: await this.accounts.setRole(admin, input.adminId, input.role, meta) };
  }

  @PoliciesGuard({ permissions: [PermissionKey.ADMIN_WRITE] })
  @Mutation(() => AdminDisableAccountOutput)
  async adminDisableAccount(
    @Args('input') input: AdminDisableAccountInput,
    @CurrentUser() admin: StaffPrincipal,
    @ClientMetaParam() meta: ClientMeta,
  ): Promise<AdminDisableAccountOutput> {
    return { account: await this.accounts.disable(admin, input.adminId, meta) };
  }

  @PoliciesGuard({ permissions: [PermissionKey.ADMIN_WRITE] })
  @Mutation(() => AdminEnableAccountOutput)
  async adminEnableAccount(
    @Args('input') input: AdminEnableAccountInput,
    @CurrentUser() admin: StaffPrincipal,
    @ClientMetaParam() meta: ClientMeta,
  ): Promise<AdminEnableAccountOutput> {
    return { account: await this.accounts.enable(admin, input.adminId, meta) };
  }

  @PoliciesGuard({ permissions: [PermissionKey.ADMIN_WRITE] })
  @Mutation(() => AdminResetTotpOutput)
  async adminResetTotp(
    @Args('input') input: AdminResetTotpInput,
    @CurrentUser() admin: StaffPrincipal,
    @ClientMetaParam() meta: ClientMeta,
  ): Promise<AdminResetTotpOutput> {
    return { account: await this.accounts.resetTotp(admin, input.adminId, meta) };
  }
}
