import { randomUUID } from 'crypto';
import { getCountryCallingCode, type CountryCode } from 'libphonenumber-js';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import {
  AuthErrorCode,
  AuthProvider,
  DAY_MS,
  DevicePlatform,
  FacebookTokenKind,
  MemberStatus,
} from '@repo/core';
import { PrismaService } from '@core/prisma/prisma.service';
import { RedisService } from '@core/redis/redis.service';
import { issueRestoreToken } from '../services/restore-token';
import { isUniqueViolation } from '@shared/utils/unique-violation.util';
import {
  AUTH_EVENTS,
  type SignedOutEvent,
  type SignedOutEverywhereEvent,
  type SignedUpEvent,
} from '../auth.events';
import { AuthError } from '@core/auth/auth.errors';
import { assertSignInAllowed, DELETION_GRACE_DAYS } from '@core/auth/account-status';
import { canonicalEmail, isPhoneUserEmail, phoneUserEmail } from '@shared/utils/email.util';
import { BAN_LIST_CHECKER, BanListChecker, type BanListQuery } from '../services/ban-list.checker';
import {
  SANCTION_APPEALS,
  type AppealOffer,
  type SanctionAppeals,
} from '../providers/sanction-appeals.provider';
import { ConsentService, ConsentVersions } from '../services/consent.service';
import { AppleGrantService } from '../services/apple-grant.service';
import { IdentityTokenService } from '../services/identity-token.service';
import { OtpService } from '../services/otp.service';
import { PhoneOtpService } from '../services/phone-otp.service';
import { ClientMeta, DeviceInfo, SessionService } from '@core/auth/session.service';

interface VerifiedSignIn {
  provider: AuthProvider;
  subject: string;
  email: string | null;
  emailVerified: boolean;
  name: string | null;
}

interface SignInContext {
  consent?: ConsentVersions | null;
  device: DeviceInfo;
  meta: ClientMeta;
}

type MemberRow = NonNullable<Awaited<ReturnType<PrismaService['user']['findUnique']>>>;

@Injectable()
export class MemberAuthService {
  private readonly logger = new Logger(MemberAuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly otp: OtpService,
    private readonly phoneOtp: PhoneOtpService,
    private readonly tokens: IdentityTokenService,
    private readonly sessions: SessionService,
    private readonly consents: ConsentService,
    private readonly redis: RedisService,
    private readonly appleGrant: AppleGrantService,
    private readonly events: EventEmitter2,
    @Inject(BAN_LIST_CHECKER) private readonly banList: BanListChecker,
    @Inject(SANCTION_APPEALS) private readonly appeals: SanctionAppeals,
  ) {}

  requestEmailOtp(email: string, locale: 'en' | 'vi', ip: string) {
    return this.otp.request(email, locale, ip);
  }

  async verifyEmailOtp(challengeId: string, code: string, ctx: SignInContext) {
    const email = await this.otp.verify(challengeId, code);
    return this.signIn(
      { provider: AuthProvider.EMAIL, subject: email, email, emailVerified: true, name: null },
      ctx,
    );
  }

  /** ACC-152. `country` is the picker's ISO code, used when the number has no `+`. */
  async requestPhoneOtp(phone: string, country: string | undefined, locale: 'en' | 'vi', ip: string) {
    const challenge = await this.phoneOtp.request(phone, country, locale, ip);
    return {
      challengeId: challenge.challengeId,
      resendAvailableAt: challenge.resendAvailableAt,
      phone: challenge.phone.e164,
    };
  }

  phoneCountries() {
    return this.phoneOtp
      .allowedCountries()
      .map((code) => ({ code, dialCode: getCountryCallingCode(code as CountryCode) }));
  }

  async verifyPhoneOtp(challengeId: string, code: string, ctx: SignInContext) {
    const phone = await this.phoneOtp.verify(challengeId, code);
    return this.signIn(
      { provider: AuthProvider.PHONE, subject: phone, email: null, emailVerified: false, name: null },
      ctx,
    );
  }

  async signInWithGoogle(idToken: string, ctx: SignInContext) {
    const verified = await this.tokens.verifyGoogle(idToken);
    return this.signIn({ provider: AuthProvider.GOOGLE, ...verified }, ctx);
  }

  async signInWithFacebook(
    token: string,
    kind: FacebookTokenKind,
    nonce: string | undefined,
    ctx: SignInContext,
  ) {
    const verified = await this.tokens.verifyFacebook(token, kind, nonce);
    return this.signIn({ provider: AuthProvider.FACEBOOK, ...verified }, ctx);
  }

  async signInWithApple(
    identityToken: string,
    rawNonce: string,
    fullName: { givenName?: string; familyName?: string } | undefined,
    ctx: SignInContext,
    authorizationCode?: string,
  ) {
    const verified = await this.tokens.verifyApple(identityToken, rawNonce);
    const name = [fullName?.givenName, fullName?.familyName].filter(Boolean).join(' ').trim() || null;
    const payload = await this.signIn({ provider: AuthProvider.APPLE, ...verified, name }, ctx);
    if (authorizationCode && verified.audience) {
      await this.storeAppleGrant(verified.subject, authorizationCode, verified.audience);
    }
    return payload;
  }

  /** ACC-17: best effort; a failed exchange never fails the sign-in. */
  async storeAppleGrant(subject: string, authorizationCode: string, clientId: string) {
    const refreshTokenEnc = await this.appleGrant.exchangeCode(authorizationCode, clientId);
    if (!refreshTokenEnc) return;
    await this.prisma.identity.updateMany({
      where: { provider: AuthProvider.APPLE, providerUserId: subject },
      data: { refreshTokenEnc, clientId },
    });
  }

  async refreshSession(refreshToken: string, deviceId: string, meta: ClientMeta) {
    const refreshed = await this.sessions.refresh(refreshToken, deviceId, meta);
    return {
      accessToken: refreshed.accessToken,
      refreshToken: refreshed.refreshToken,
      accessTokenExpiresAt: refreshed.accessTokenExpiresAt,
      user: this.toAuthUser(refreshed.user),
      isNewUser: false,
      needsConsent: !(await this.consents.hasCurrent(refreshed.user.id)),
    };
  }

  async mySessions(userId: string, currentSessionId: string) {
    const rows = await this.sessions.listActive(userId);
    return rows.map((s) => ({
      id: s.id,
      deviceId: s.deviceId,
      deviceName: s.deviceName,
      platform: s.platform as DevicePlatform,
      lastUsedAt: s.lastUsedAt,
      createdAt: s.createdAt,
      isCurrent: s.id === currentSessionId,
    }));
  }

  async signOut(sessionId: string) {
    const session = await this.prisma.session.findUnique({
      where: { id: sessionId },
      select: { userId: true, deviceId: true },
    });
    await this.sessions.revoke(sessionId);
    if (session)
      this.events.emit(AUTH_EVENTS.signedOut, {
        userId: session.userId,
        deviceId: session.deviceId,
      } satisfies SignedOutEvent);
  }

  async signOutEverywhere(userId: string) {
    await this.sessions.revokeAllForUser(userId);
    this.events.emit(AUTH_EVENTS.signedOutEverywhere, { userId } satisfies SignedOutEverywhereEvent);
  }

  async revokeSession(userId: string, sessionId: string) {
    const session = await this.prisma.session.findFirst({
      where: { id: sessionId, userId },
      select: { deviceId: true },
    });
    const revoked = await this.sessions.revokeOwn(userId, sessionId);
    if (revoked && session)
      this.events.emit(AUTH_EVENTS.signedOut, {
        userId,
        deviceId: session.deviceId,
      } satisfies SignedOutEvent);
    return revoked;
  }

  async acceptConsent(userId: string, consent: ConsentVersions, meta: ClientMeta) {
    await this.consents.accept(userId, consent, meta);
    return true;
  }

  private async signIn(verified: VerifiedSignIn, ctx: SignInContext, retried = false) {
    const subject =
      verified.provider === AuthProvider.EMAIL || verified.provider === AuthProvider.PHONE
        ? null
        : `${verified.provider.toLowerCase()}:${verified.subject}`;
    const isPhone = verified.provider === AuthProvider.PHONE;
    const banQuery: BanListQuery = {
      email: verified.email ? canonicalEmail(verified.email) : null,
      subject: isPhone ? null : subject,
      phone: isPhone ? verified.subject : null,
    };
    const banned = await this.banList.isBanned(banQuery);
    if (banned)
      throw new AuthError(
        AuthErrorCode.ACCOUNT_BANNED,
        await this.appealOffer(() => this.appeals.forBanList(banQuery)),
      );

    try {
      const { user, isNewUser } = await this.resolveUser(verified, ctx);
      const session = await this.sessions.create(user.id, ctx.device, ctx.meta);
      if (isNewUser) {
        this.events.emit(AUTH_EVENTS.signedUp, {
          userId: user.id,
          method: verified.provider.toLowerCase() as SignedUpEvent['method'],
        } satisfies SignedUpEvent);
      }
      const needsConsent = isNewUser ? false : !(await this.consents.hasCurrent(user.id));
      this.logger.log(`member_sign_in userId=${user.id} provider=${verified.provider} new=${isNewUser}`);
      return {
        accessToken: session.accessToken,
        refreshToken: session.refreshToken,
        accessTokenExpiresAt: session.accessTokenExpiresAt,
        user: this.toAuthUser(user),
        isNewUser,
        needsConsent,
      };
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      // Two first sign-ins raced; the loser finds the winner's rows on the second pass.
      if (retried) throw new AuthError(AuthErrorCode.IDENTITY_IN_USE);
      return this.signIn(verified, ctx, true);
    }
  }

  /** Finds the user for the identity, links by verified email (ACC-15), or creates one (ACC-10). */
  private async resolveUser(
    verified: VerifiedSignIn,
    ctx: SignInContext,
  ): Promise<{ user: MemberRow; isNewUser: boolean }> {
    const identity = await this.prisma.identity.findUnique({
      where: { provider_providerUserId: { provider: verified.provider, providerUserId: verified.subject } },
      include: { user: true },
    });
    let user: MemberRow | null = identity?.user ?? null;

    if (!user && verified.email && verified.emailVerified) {
      const sameEmail = await this.prisma.identity.findFirst({
        where: { email: verified.email, emailVerified: true },
        include: { user: true },
      });
      user = sameEmail?.user ?? null;
    }

    if (user) {
      if (user.status === MemberStatus.DELETED) await this.refuseDeleted(user);
      await this.assertAllowed(user);
      if (!identity) await this.linkIdentity(user.id, verified);
      if (!user.name && verified.name) {
        user = await this.prisma.user.update({ where: { id: user.id }, data: { name: verified.name } });
      }
      return { user, isNewUser: false };
    }

    // ACC-25: no user row without the current consent.
    await this.consents.assertCurrent(ctx.consent);
    const isPhone = verified.provider === AuthProvider.PHONE;
    if (!verified.email && !isPhone) throw new AuthError(AuthErrorCode.INVALID_ID_TOKEN);
    const consent = ctx.consent as ConsentVersions;
    const id = randomUUID();
    // ACC-152: a phone-only user has no email; `users.email` is required and unique, so it holds a placeholder.
    const email = verified.email ?? phoneUserEmail(id);
    const created = await this.prisma.$transaction(async (tx) => {
      const row = await tx.user.create({
        data: {
          id,
          email,
          phone: isPhone ? verified.subject : null,
          name: verified.name,
          status: MemberStatus.ONBOARDING,
          identities: {
            create: {
              provider: verified.provider,
              providerUserId: verified.subject,
              email: verified.email,
              emailVerified: verified.emailVerified,
            },
          },
        },
      });
      await this.consents.record(
        row.id,
        consent,
        { ...ctx.meta, platform: ctx.device.platform, appVersion: ctx.device.appVersion },
        tx,
      );
      return row;
    });
    return { user: created, isNewUser: true };
  }

  /** The status-table refusal; a ban or suspension also carries the appeal fields (MOD-81). */
  private async assertAllowed(user: MemberRow): Promise<void> {
    try {
      assertSignInAllowed(user);
    } catch (error) {
      if (
        !(error instanceof AuthError) ||
        (error.code !== AuthErrorCode.ACCOUNT_BANNED && error.code !== AuthErrorCode.ACCOUNT_SUSPENDED)
      ) {
        throw error;
      }
      const {
        statusCode: _s,
        code: _c,
        message: _m,
        error: _e,
        ...extra
      } = error.getResponse() as Record<string, unknown>;
      throw new AuthError(error.code, {
        ...extra,
        ...(await this.appealOffer(() => this.appeals.forUser(user.id))),
      });
    }
  }

  /** A failed lookup never changes the refusal; the screen then offers no appeal this time. */
  private async appealOffer(load: () => Promise<AppealOffer>): Promise<Partial<AppealOffer>> {
    try {
      return await load();
    } catch (error) {
      this.logger.warn(`appeal_offer_failed: ${(error as Error).message}`);
      return {};
    }
  }

  /** ACC-62: pending deletion, with a restore token for `restoreAccount` (users module). */
  private async refuseDeleted(user: MemberRow): Promise<never> {
    const purgeAt =
      user.purgeAfter ?? new Date((user.deletedAt ?? new Date()).getTime() + DELETION_GRACE_DAYS * DAY_MS);
    const restorable = !user.purgedAt && purgeAt > new Date();
    const restoreToken = restorable ? await issueRestoreToken(this.redis, user.id) : null;
    throw new AuthError(AuthErrorCode.ACCOUNT_PENDING_DELETION, {
      purgeAt: purgeAt.toISOString(),
      restoreToken,
    });
  }

  private linkIdentity(userId: string, verified: VerifiedSignIn) {
    return this.prisma.identity.create({
      data: {
        userId,
        provider: verified.provider,
        providerUserId: verified.subject,
        email: verified.email,
        emailVerified: verified.emailVerified,
      },
    });
  }

  private toAuthUser(user: MemberRow) {
    return {
      id: user.id,
      email: isPhoneUserEmail(user.email) ? null : user.email,
      name: user.name,
      status: user.status as MemberStatus,
    };
  }
}
