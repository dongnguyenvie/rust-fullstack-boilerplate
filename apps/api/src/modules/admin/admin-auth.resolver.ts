import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import { PoliciesGuard } from '@core/guards/policies.guard';
import { PUBLIC_REFRESH_RATE_LIMIT, PublicRateLimit } from '@core/rate-limit/public-rate-limit.guard';
import { ClientMetaParam } from '@modules/auth/decorators/client-meta.decorator';
import type { ClientMeta } from '@modules/auth/services/session.service';
import { AdminAuthService } from './services/admin-auth.service';
import type { StaffPrincipal } from '@core/auth/principals';
import { AdminChangePasswordInput } from './dtos/admin-change-password.input';
import { AdminChangePasswordOutput } from './dtos/admin-change-password.output';
import { AdminConfirmTotpInput } from './dtos/admin-confirm-totp.input';
import { AdminConfirmTotpOutput } from './dtos/admin-confirm-totp.output';
import { AdminMeOutput } from './dtos/admin-me.output';
import { AdminRefreshInput } from './dtos/admin-refresh.input';
import { AdminRefreshOutput } from './dtos/admin-refresh.output';
import { AdminSetupTotpInput } from './dtos/admin-setup-totp.input';
import { AdminSetupTotpOutput } from './dtos/admin-setup-totp.output';
import { AdminSignInInput } from './dtos/admin-sign-in.input';
import { AdminSignInOutput } from './dtos/admin-sign-in.output';
import { AdminSignOutOutput } from './dtos/admin-sign-out.output';
import { AdminVerifyTotpInput } from './dtos/admin-verify-totp.input';
import { AdminVerifyTotpOutput } from './dtos/admin-verify-totp.output';

@Resolver()
export class AdminAuthResolver {
  constructor(private readonly auth: AdminAuthService) {}

  /** Step 1: email + password. Returns a challenge for the TOTP step (or for enrolment on first sign-in). */
  @PublicRateLimit('admin.signIn')
  @Mutation(() => AdminSignInOutput)
  adminSignIn(@Args('input') input: AdminSignInInput, @ClientMetaParam() meta: ClientMeta) {
    return this.auth.signIn(input.email, input.password, meta);
  }

  /** Step 2: authenticator code or recovery code. Returns admin tokens. */
  @PublicRateLimit('admin.verifyTotp')
  @Mutation(() => AdminVerifyTotpOutput)
  async adminVerifyTotp(
    @Args('input') input: AdminVerifyTotpInput,
    @ClientMetaParam() meta: ClientMeta,
  ): Promise<AdminVerifyTotpOutput> {
    return { session: await this.auth.verifyTotp(input.challengeId, input.code, meta) };
  }

  /** First sign-in: the otpauth URI to scan. */
  @PublicRateLimit('admin.totpSetup')
  @Mutation(() => AdminSetupTotpOutput)
  adminSetupTotp(@Args('input') input: AdminSetupTotpInput) {
    return this.auth.totpSetup(input.challengeId);
  }

  /** First sign-in: confirms the authenticator; returns the tokens and the recovery codes (shown once). */
  @PublicRateLimit('admin.totpConfirm')
  @Mutation(() => AdminConfirmTotpOutput)
  async adminConfirmTotp(
    @Args('input') input: AdminConfirmTotpInput,
    @ClientMetaParam() meta: ClientMeta,
  ): Promise<AdminConfirmTotpOutput> {
    return { session: await this.auth.totpConfirm(input.challengeId, input.code, meta) };
  }

  @PublicRateLimit('admin.refresh', PUBLIC_REFRESH_RATE_LIMIT)
  @Mutation(() => AdminRefreshOutput)
  async adminRefresh(
    @Args('input') input: AdminRefreshInput,
    @ClientMetaParam() meta: ClientMeta,
  ): Promise<AdminRefreshOutput> {
    return { session: await this.auth.refresh(input.refreshToken, meta) };
  }

  @PoliciesGuard()
  @Mutation(() => AdminSignOutOutput)
  async adminSignOut(
    @CurrentUser() admin: StaffPrincipal,
    @ClientMetaParam() meta: ClientMeta,
  ): Promise<AdminSignOutOutput> {
    await this.auth.signOut(admin, meta);
    return { ok: true };
  }

  @PoliciesGuard()
  @Mutation(() => AdminChangePasswordOutput)
  async adminChangePassword(
    @Args('input') input: AdminChangePasswordInput,
    @CurrentUser() admin: StaffPrincipal,
    @ClientMetaParam() meta: ClientMeta,
  ): Promise<AdminChangePasswordOutput> {
    await this.auth.changePassword(admin, input.currentPassword, input.newPassword, meta);
    return { ok: true };
  }

  /** Role and permissions for the UI; the server checks every call regardless (ADM-7). */
  @PoliciesGuard()
  @Query(() => AdminMeOutput)
  async adminMe(@CurrentUser() admin: StaffPrincipal): Promise<AdminMeOutput> {
    return { admin: await this.auth.me(admin.id) };
  }
}
