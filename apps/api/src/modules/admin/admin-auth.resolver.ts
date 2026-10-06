import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import { PoliciesGuard } from '@core/guards/policies.guard';
import { PUBLIC_REFRESH_RATE_LIMIT, PublicRateLimit } from '@core/rate-limit/public-rate-limit.guard';
import { ClientMetaParam } from '../auth/decorators/client-meta.decorator';
import type { ClientMeta } from '../auth/services/session.service';
import { AdminAuthService } from './admin-auth.service';
import type { StaffPrincipal } from '@core/auth/principals';
import {
  AdminAuthPayload,
  AdminChangePasswordInput,
  AdminMe,
  AdminRefreshInput,
  AdminSignInInput,
  AdminSignInPayload,
  AdminTotpSetupInput,
  AdminTotpSetupPayload,
  AdminVerifyTotpInput,
} from './dtos/admin-auth.dto';

@Resolver()
export class AdminAuthResolver {
  constructor(private readonly auth: AdminAuthService) {}

  /** Step 1: email + password. Returns a challenge for the TOTP step (or for enrolment on first sign-in). */
  @PublicRateLimit('admin.signIn')
  @Mutation(() => AdminSignInPayload)
  adminSignIn(@Args('input') input: AdminSignInInput, @ClientMetaParam() meta: ClientMeta) {
    return this.auth.signIn(input.email, input.password, meta);
  }

  /** Step 2: authenticator code or recovery code. Returns admin tokens. */
  @PublicRateLimit('admin.verifyTotp')
  @Mutation(() => AdminAuthPayload)
  adminVerifyTotp(@Args('input') input: AdminVerifyTotpInput, @ClientMetaParam() meta: ClientMeta) {
    return this.auth.verifyTotp(input.challengeId, input.code, meta);
  }

  /** First sign-in: the otpauth URI to scan. */
  @PublicRateLimit('admin.totpSetup')
  @Mutation(() => AdminTotpSetupPayload)
  adminTotpSetup(@Args('input') input: AdminTotpSetupInput) {
    return this.auth.totpSetup(input.challengeId);
  }

  /** First sign-in: confirms the authenticator; returns the tokens and the recovery codes (shown once). */
  @PublicRateLimit('admin.totpConfirm')
  @Mutation(() => AdminAuthPayload)
  adminTotpConfirm(@Args('input') input: AdminVerifyTotpInput, @ClientMetaParam() meta: ClientMeta) {
    return this.auth.totpConfirm(input.challengeId, input.code, meta);
  }

  @PublicRateLimit('admin.refresh', PUBLIC_REFRESH_RATE_LIMIT)
  @Mutation(() => AdminAuthPayload)
  adminRefresh(@Args('input') input: AdminRefreshInput, @ClientMetaParam() meta: ClientMeta) {
    return this.auth.refresh(input.refreshToken, meta);
  }

  @PoliciesGuard()
  @Mutation(() => Boolean)
  async adminSignOut(@CurrentUser() admin: StaffPrincipal, @ClientMetaParam() meta: ClientMeta) {
    await this.auth.signOut(admin, meta);
    return true;
  }

  @PoliciesGuard()
  @Mutation(() => Boolean)
  async adminChangePassword(
    @Args('input') input: AdminChangePasswordInput,
    @CurrentUser() admin: StaffPrincipal,
    @ClientMetaParam() meta: ClientMeta,
  ) {
    await this.auth.changePassword(admin, input.currentPassword, input.newPassword, meta);
    return true;
  }

  /** Role and permissions for the UI; the server checks every call regardless (ADM-7). */
  @PoliciesGuard()
  @Query(() => AdminMe)
  adminMe(@CurrentUser() admin: StaffPrincipal) {
    return this.auth.me(admin.id);
  }
}
