import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { PUBLIC_REFRESH_RATE_LIMIT, PublicRateLimit } from '@core/rate-limit/public-rate-limit.guard';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import { ClientMetaParam } from '@core/auth/client-meta.decorator';
import { MemberGuard, MemberGuardSkipConsent } from '@core/guards/member-auth.guard';
import type { MemberPrincipal } from '@core/auth/principals';
import type { ClientMeta } from '@core/auth/session.service';
import { AcceptConsentInput } from './dtos/accept-consent.input';
import { AcceptConsentOutput } from './dtos/accept-consent.output';
import { MySessionsOutput } from './dtos/my-sessions.output';
import { PhoneCountriesOutput } from './dtos/phone-countries.output';
import { RefreshSessionInput } from './dtos/refresh-session.input';
import { RefreshSessionOutput } from './dtos/refresh-session.output';
import { RequestEmailOtpInput } from './dtos/request-email-otp.input';
import { RequestEmailOtpOutput } from './dtos/request-email-otp.output';
import { RequestPhoneOtpInput } from './dtos/request-phone-otp.input';
import { RequestPhoneOtpOutput } from './dtos/request-phone-otp.output';
import { RevokeSessionInput } from './dtos/revoke-session.input';
import { RevokeSessionOutput } from './dtos/revoke-session.output';
import { SignInWithAppleInput } from './dtos/sign-in-with-apple.input';
import { SignInWithAppleOutput } from './dtos/sign-in-with-apple.output';
import { SignInWithFacebookInput } from './dtos/sign-in-with-facebook.input';
import { SignInWithFacebookOutput } from './dtos/sign-in-with-facebook.output';
import { SignInWithGoogleInput } from './dtos/sign-in-with-google.input';
import { SignInWithGoogleOutput } from './dtos/sign-in-with-google.output';
import { SignOutEverywhereOutput } from './dtos/sign-out-everywhere.output';
import { SignOutOutput } from './dtos/sign-out.output';
import { VerifyEmailOtpInput } from './dtos/verify-email-otp.input';
import { VerifyEmailOtpOutput } from './dtos/verify-email-otp.output';
import { VerifyPhoneOtpInput } from './dtos/verify-phone-otp.input';
import { VerifyPhoneOtpOutput } from './dtos/verify-phone-otp.output';
import { MemberAuthService } from './member-auth.service';

@Resolver()
export class MemberAuthResolver {
  constructor(private readonly auth: MemberAuthService) {}

  @PublicRateLimit('member.requestEmailOtp')
  @Mutation(() => RequestEmailOtpOutput)
  async requestEmailOtp(
    @Args('input') input: RequestEmailOtpInput,
    @ClientMetaParam() meta: ClientMeta,
  ): Promise<RequestEmailOtpOutput> {
    return { challenge: await this.auth.requestEmailOtp(input.email, input.locale, meta.ip ?? 'unknown') };
  }

  @PublicRateLimit('member.verifyEmailOtp')
  @Mutation(() => VerifyEmailOtpOutput)
  async verifyEmailOtp(
    @Args('input') input: VerifyEmailOtpInput,
    @ClientMetaParam() meta: ClientMeta,
  ): Promise<VerifyEmailOtpOutput> {
    return {
      session: await this.auth.verifyEmailOtp(input.challengeId, input.code, {
        consent: input.consent,
        device: input.device,
        meta,
      }),
    };
  }

  @PublicRateLimit('member.requestPhoneOtp')
  @Mutation(() => RequestPhoneOtpOutput)
  async requestPhoneOtp(
    @Args('input') input: RequestPhoneOtpInput,
    @ClientMetaParam() meta: ClientMeta,
  ): Promise<RequestPhoneOtpOutput> {
    const { phone, ...challenge } = await this.auth.requestPhoneOtp(
      input.phone,
      input.country,
      input.locale,
      meta.ip ?? 'unknown',
    );
    return { challenge, phone };
  }

  @PublicRateLimit('member.verifyPhoneOtp')
  @Mutation(() => VerifyPhoneOtpOutput)
  async verifyPhoneOtp(
    @Args('input') input: VerifyPhoneOtpInput,
    @ClientMetaParam() meta: ClientMeta,
  ): Promise<VerifyPhoneOtpOutput> {
    return {
      session: await this.auth.verifyPhoneOtp(input.challengeId, input.code, {
        consent: input.consent,
        device: input.device,
        meta,
      }),
    };
  }

  /** ACC-151: the countries the pickers offer. */
  @Query(() => PhoneCountriesOutput)
  phoneCountries(): PhoneCountriesOutput {
    return { countries: this.auth.phoneCountries() };
  }

  @PublicRateLimit('member.signInWithGoogle')
  @Mutation(() => SignInWithGoogleOutput)
  async signInWithGoogle(
    @Args('input') input: SignInWithGoogleInput,
    @ClientMetaParam() meta: ClientMeta,
  ): Promise<SignInWithGoogleOutput> {
    return {
      session: await this.auth.signInWithGoogle(input.idToken, {
        consent: input.consent,
        device: input.device,
        meta,
      }),
    };
  }

  @PublicRateLimit('member.signInWithFacebook')
  @Mutation(() => SignInWithFacebookOutput)
  async signInWithFacebook(
    @Args('input') input: SignInWithFacebookInput,
    @ClientMetaParam() meta: ClientMeta,
  ): Promise<SignInWithFacebookOutput> {
    return {
      session: await this.auth.signInWithFacebook(input.token, input.kind, input.nonce, {
        consent: input.consent,
        device: input.device,
        meta,
      }),
    };
  }

  @PublicRateLimit('member.signInWithApple')
  @Mutation(() => SignInWithAppleOutput)
  async signInWithApple(
    @Args('input') input: SignInWithAppleInput,
    @ClientMetaParam() meta: ClientMeta,
  ): Promise<SignInWithAppleOutput> {
    return {
      session: await this.auth.signInWithApple(
        input.identityToken,
        input.rawNonce,
        input.fullName,
        { consent: input.consent, device: input.device, meta },
        input.authorizationCode,
      ),
    };
  }

  @PublicRateLimit('member.refreshSession', PUBLIC_REFRESH_RATE_LIMIT)
  @Mutation(() => RefreshSessionOutput)
  async refreshSession(
    @Args('input') input: RefreshSessionInput,
    @ClientMetaParam() meta: ClientMeta,
  ): Promise<RefreshSessionOutput> {
    return { session: await this.auth.refreshSession(input.refreshToken, input.deviceId, meta) };
  }

  @MemberGuardSkipConsent()
  @Mutation(() => AcceptConsentOutput)
  async acceptConsent(
    @Args('input') input: AcceptConsentInput,
    @CurrentUser() user: MemberPrincipal,
    @ClientMetaParam() meta: ClientMeta,
  ): Promise<AcceptConsentOutput> {
    return { ok: await this.auth.acceptConsent(user.id, input, meta) };
  }

  /** Signs out the current device. */
  @MemberGuardSkipConsent()
  @Mutation(() => SignOutOutput)
  async signOut(@CurrentUser() user: MemberPrincipal): Promise<SignOutOutput> {
    await this.auth.signOut(user.sessionId);
    return { ok: true };
  }

  @MemberGuardSkipConsent()
  @Mutation(() => SignOutEverywhereOutput)
  async signOutEverywhere(@CurrentUser() user: MemberPrincipal): Promise<SignOutEverywhereOutput> {
    await this.auth.signOutEverywhere(user.id);
    return { ok: true };
  }

  @MemberGuard()
  @Query(() => MySessionsOutput)
  async mySessions(@CurrentUser() user: MemberPrincipal): Promise<MySessionsOutput> {
    return { sessions: await this.auth.mySessions(user.id, user.sessionId) };
  }

  @MemberGuard()
  @Mutation(() => RevokeSessionOutput)
  async revokeSession(
    @Args('input') input: RevokeSessionInput,
    @CurrentUser() user: MemberPrincipal,
  ): Promise<RevokeSessionOutput> {
    return { ok: await this.auth.revokeSession(user.id, input.id) };
  }
}
