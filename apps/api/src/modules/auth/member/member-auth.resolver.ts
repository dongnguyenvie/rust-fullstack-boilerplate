import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { PUBLIC_REFRESH_RATE_LIMIT, PublicRateLimit } from '@core/rate-limit/public-rate-limit.guard';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import { ClientMetaParam } from '../decorators/client-meta.decorator';
import { MemberGuard, MemberGuardSkipConsent } from '@core/guards/member-auth.guard';
import type { MemberPrincipal } from '@core/auth/principals';
import type { ClientMeta } from '../services/session.service';
import { MemberAuthService } from './member-auth.service';
import {
  AuthPayload,
  ConsentInput,
  OtpChallenge,
  MemberSession,
  RefreshSessionInput,
  PhoneCountry,
  RequestEmailOtpInput,
  RequestPhoneOtpInput,
  SignInWithAppleInput,
  SignInWithFacebookInput,
  SignInWithGoogleInput,
  VerifyEmailOtpInput,
  VerifyPhoneOtpInput,
} from './member-auth.dto';

@Resolver()
export class MemberAuthResolver {
  constructor(private readonly auth: MemberAuthService) {}

  @PublicRateLimit('member.requestEmailOtp')
  @Mutation(() => OtpChallenge)
  requestEmailOtp(@Args('input') input: RequestEmailOtpInput, @ClientMetaParam() meta: ClientMeta) {
    return this.auth.requestEmailOtp(input.email, input.locale, meta.ip ?? 'unknown');
  }

  @PublicRateLimit('member.verifyEmailOtp')
  @Mutation(() => AuthPayload)
  verifyEmailOtp(@Args('input') input: VerifyEmailOtpInput, @ClientMetaParam() meta: ClientMeta) {
    return this.auth.verifyEmailOtp(input.challengeId, input.code, { consent: input.consent, device: input.device, meta });
  }

  @PublicRateLimit('member.requestPhoneOtp')
  @Mutation(() => OtpChallenge)
  requestPhoneOtp(@Args('input') input: RequestPhoneOtpInput, @ClientMetaParam() meta: ClientMeta) {
    return this.auth.requestPhoneOtp(input.phone, input.country, input.locale, meta.ip ?? 'unknown');
  }

  @PublicRateLimit('member.verifyPhoneOtp')
  @Mutation(() => AuthPayload)
  verifyPhoneOtp(@Args('input') input: VerifyPhoneOtpInput, @ClientMetaParam() meta: ClientMeta) {
    return this.auth.verifyPhoneOtp(input.challengeId, input.code, { consent: input.consent, device: input.device, meta });
  }

  /** ACC-151: the countries the pickers offer. */
  @Query(() => [PhoneCountry])
  phoneCountries() {
    return this.auth.phoneCountries();
  }

  @PublicRateLimit('member.signInWithGoogle')
  @Mutation(() => AuthPayload)
  signInWithGoogle(@Args('input') input: SignInWithGoogleInput, @ClientMetaParam() meta: ClientMeta) {
    return this.auth.signInWithGoogle(input.idToken, { consent: input.consent, device: input.device, meta });
  }

  @PublicRateLimit('member.signInWithFacebook')
  @Mutation(() => AuthPayload)
  signInWithFacebook(@Args('input') input: SignInWithFacebookInput, @ClientMetaParam() meta: ClientMeta) {
    return this.auth.signInWithFacebook(input.token, input.kind, input.nonce, { consent: input.consent, device: input.device, meta });
  }

  @PublicRateLimit('member.signInWithApple')
  @Mutation(() => AuthPayload)
  signInWithApple(@Args('input') input: SignInWithAppleInput, @ClientMetaParam() meta: ClientMeta) {
    return this.auth.signInWithApple(input.identityToken, input.rawNonce, input.fullName, {
      consent: input.consent,
      device: input.device,
      meta,
    }, input.authorizationCode);
  }

  /** Wide window: every app on a carrier NAT shares an IP and refreshes on its own. */
  @PublicRateLimit('member.refreshSession', PUBLIC_REFRESH_RATE_LIMIT)
  @Mutation(() => AuthPayload)
  refreshSession(@Args('input') input: RefreshSessionInput, @ClientMetaParam() meta: ClientMeta) {
    return this.auth.refreshSession(input.refreshToken, input.deviceId, meta);
  }

  @MemberGuardSkipConsent()
  @Mutation(() => Boolean)
  async acceptConsent(
    @Args('input') input: ConsentInput,
    @CurrentUser() user: MemberPrincipal,
    @ClientMetaParam() meta: ClientMeta,
  ) {
    return this.auth.acceptConsent(user.id, input, meta);
  }

  /** Signs out the current device. */
  @MemberGuardSkipConsent()
  @Mutation(() => Boolean)
  async signOut(@CurrentUser() user: MemberPrincipal) {
    await this.auth.signOut(user.sessionId);
    return true;
  }

  @MemberGuardSkipConsent()
  @Mutation(() => Boolean)
  async signOutEverywhere(@CurrentUser() user: MemberPrincipal) {
    await this.auth.signOutEverywhere(user.id);
    return true;
  }

  @MemberGuard()
  @Query(() => [MemberSession])
  mySessions(@CurrentUser() user: MemberPrincipal) {
    return this.auth.mySessions(user.id, user.sessionId);
  }

  @MemberGuard()
  @Mutation(() => Boolean)
  revokeSession(@Args('id') id: string, @CurrentUser() user: MemberPrincipal) {
    return this.auth.revokeSession(user.id, id);
  }
}
