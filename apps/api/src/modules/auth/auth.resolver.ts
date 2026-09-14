import { Mutation, Query, Args, Resolver } from '@nestjs/graphql';
import { CurrentUser } from '../@core/decorators/current-user.decorator';
import { PoliciesGuard } from '../@core/guards/policies.guard';
import { AuthService } from './auth.service';
import { SignInInput, SignInDataOutput } from './dtos/sign-in.dto';
import { Admin_GetUsersOutput } from './dtos/list-users.dto';
import { PaginationInput } from '@modules/@shared/dtos/pagination.input';
import { Admin_GetDashboardStatsDataOutput } from './dtos/dashboard-stats.dto';
import { MyAccessDataOutput } from './dtos/my-access.dto';
import { Admin_UpdateUserPrivilegesInput, Admin_UpdateUserPrivilegesDataOutput } from './dtos/update-user-privileges.dto';
import { VerifyTwoFactorInput, VerifyTwoFactorDataOutput } from './dtos/verify-two-factor.input';
import { ResendTwoFactorEmailInput, ResendTwoFactorEmailOutput } from './dtos/resend-two-factor-email.dto';
import { User } from '@generated-dto/user/user.model';
import type { SafeAuthUser } from './safe-auth-user.mapper';
import { PermissionKey, Privilege } from '@repo/core';

@Resolver()
export class AuthResolver {
  constructor(private readonly authService: AuthService) {}

  /** Staff sign-in with email and password. Returns 2FA challenge or full session. */
  @Mutation(() => SignInDataOutput)
  async signIn(@Args('input') input: SignInInput): Promise<SignInDataOutput> {
    return { data: await this.authService.signIn(input) };
  }

  /** Complete 2FA verification — exchanges preAuthToken + code for a real JWT. */
  @Mutation(() => VerifyTwoFactorDataOutput)
  async verifyTwoFactor(@Args('input') input: VerifyTwoFactorInput): Promise<VerifyTwoFactorDataOutput> {
    return { data: await this.authService.verifyTwoFactor(input.preAuthToken, input.code) };
  }

  /** Resend email OTP — rate-limited to 3 per 5-minute window. */
  @Mutation(() => ResendTwoFactorEmailOutput)
  async resendTwoFactorEmail(
    @Args('input') input: ResendTwoFactorEmailInput,
  ): Promise<ResendTwoFactorEmailOutput> {
    return this.authService.resendEmailChallenge(input.preAuthToken);
  }

  /**
   * Update a user's numeric privileges — SUPER_ADMIN only.
   *
   * Deliberately not a grantable permission: the only meaningful privilege is
   * SUPER_ADMIN, which bypasses every permission check, so gating this on a
   * grantable permission would let any admin holding it promote themselves out
   * of the RBAC system entirely.
   */
  @PoliciesGuard({ privileges: [Privilege.SUPER_ADMIN] })
  @Mutation(() => Admin_UpdateUserPrivilegesDataOutput)
  async admin_updateUserPrivileges(
    @Args('input') input: Admin_UpdateUserPrivilegesInput,
    @CurrentUser() actor: { id: string },
  ): Promise<{ data: SafeAuthUser }> {
    return {
      data: await this.authService.updateUserPrivileges(input.userId, input.privileges, actor.id),
    };
  }

  /** Get current authenticated user — includes twoFactorEnabled, twoFactorMethod. */
  @PoliciesGuard()
  @Query(() => User)
  async me(@CurrentUser() currentUser: { id: string }): Promise<SafeAuthUser | null> {
    return this.authService.getMe(currentUser.id);
  }

  /** Current user's roles + permissions — for client routing and UI gating. */
  @PoliciesGuard()
  @Query(() => MyAccessDataOutput, { description: 'Current user roles and permissions' })
  async myAccess(@CurrentUser() currentUser: { id: string }): Promise<MyAccessDataOutput> {
    return { data: await this.authService.getMyAccess(currentUser.id) };
  }

  /** List all users — requires the user:read permission. */
  @PoliciesGuard({ permissions: [PermissionKey.USER_READ] })
  @Query(() => Admin_GetUsersOutput, { description: 'List all users' })
  async admin_getUsers(
    @Args('pagination', { nullable: true }) pagination?: PaginationInput,
  ): Promise<{ data: SafeAuthUser[]; meta: { total: number; page: number; limit: number } }> {
    return this.authService.listUsers(pagination);
  }

  /** Dashboard summary stats (user and role counts) — requires the user:read permission. */
  @PoliciesGuard({ permissions: [PermissionKey.USER_READ] })
  @Query(() => Admin_GetDashboardStatsDataOutput, { description: 'Get dashboard statistics' })
  async admin_getDashboardStats(): Promise<Admin_GetDashboardStatsDataOutput> {
    return { data: await this.authService.getDashboardStats() };
  }
}
