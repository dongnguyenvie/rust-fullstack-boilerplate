import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { PublicRateLimit } from '@core/rate-limit/public-rate-limit.guard';
import { CurrentUser } from '@core/decorators/current-user.decorator';
import { ClientMetaParam } from '../decorators/client-meta.decorator';
import { MemberGuard, MemberGuardSkipConsent, MemberPrincipal } from '../guards/member-auth.guard';
import type { ClientMeta } from '../services/session.service';
import { MemberAuthService } from './member-auth.service';
import {
  AuthPayload,
  ConsentInput,
  EmailOtpChallenge,
  MemberSession,
  RefreshSessionInput,
  RequestEmailOtpInput,
  SignInWithAppleInput,
  SignInWithGoogleInput,
  VerifyEmailOtpInput,
} from './member-auth.dto';

@Resolver()
export class MemberAuthResolver {
  constructor(private readonly auth: MemberAuthService) {}

  @Mutation(() => EmailOtpChallenge)
  requestEmailOtp(@Args('input') input: RequestEmailOtpInput, @ClientMetaParam() meta: ClientMeta) {
    return this.auth.requestEmailOtp(input.email, input.locale, meta.ip ?? 'unknown');
  }

  @PublicRateLimit('member.verifyEmailOtp')
  @Mutation(() => AuthPayload)
  verifyEmailOtp(@Args('input') input: VerifyEmailOtpInput, @ClientMetaParam() meta: ClientMeta) {
    return this.auth.verifyEmailOtp(input.challengeId, input.code, { consent: input.consent, device: input.device, meta });
  }

  @PublicRateLimit('member.signInWithGoogle')
  @Mutation(() => AuthPayload)
  signInWithGoogle(@Args('input') input: SignInWithGoogleInput, @ClientMetaParam() meta: ClientMeta) {
    return this.auth.signInWithGoogle(input.idToken, { consent: input.consent, device: input.device, meta });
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
