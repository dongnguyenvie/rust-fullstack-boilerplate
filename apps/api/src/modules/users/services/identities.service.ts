import { Inject, Injectable, Logger } from '@nestjs/common';
import { AuthProvider, FacebookTokenKind, Locale, MemberStatus, UserErrorCode } from '@repo/core';
import { PrismaService } from '@core/prisma/prisma.service';
import { RedisService } from '@core/redis/redis.service';
import { EMAIL_SERVICE, IEmailService } from '@core/email/email.service.interface';
import { isUniqueViolation } from '@shared/utils/unique-violation.util';
import { BAN_LIST_CHECKER, BanListChecker } from '@modules/auth/services/ban-list.checker';
import { IdentityTokenService, type VerifiedIdentity } from '@modules/auth/services/identity-token.service';
import { MemberAuthService } from '@modules/auth/member/member-auth.service';
import { OtpService } from '@modules/auth/services/otp.service';
import { PhoneOtpService } from '@modules/auth/services/phone-otp.service';
import { canonicalEmail, isValidEmail, normalizeEmail, phoneUserEmail } from '@modules/auth/utils/email.util';
import { UserError } from '../users.errors';
import { EMAIL_CHANGE_TTL_S } from '../users.constants';
import { AccountDeletionService } from './account-deletion.service';

const pendingKey = (userId: string) => `email-change:${userId}`;
const pendingPhoneKey = (userId: string) => `phone-change:${userId}`;

interface PendingPhoneChange {
  challengeId: string;
  phone: string;
}

interface PendingEmailChange {
  challengeId: string;
  email: string;
}

/**
 * Linked identities and change email (ACC-20..23, ACC-45..48). Recovery is
 * signing in with a linked Google / Apple identity (handled by auth) and then
 * changing the email here.
 */
@Injectable()
export class IdentitiesService {
  private readonly logger = new Logger(IdentitiesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly otp: OtpService,
    private readonly phoneOtp: PhoneOtpService,
    private readonly tokens: IdentityTokenService,
    private readonly memberAuth: MemberAuthService,
    private readonly deletion: AccountDeletionService,
    @Inject(EMAIL_SERVICE) private readonly email: IEmailService,
    @Inject(BAN_LIST_CHECKER) private readonly banList: BanListChecker,
  ) {}

  async myIdentities(userId: string) {
    const rows = await this.prisma.identity.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } });
    return rows.map((row) => ({
      id: row.id,
      provider: row.provider as AuthProvider,
      email: row.email,
      phone: row.provider === AuthProvider.PHONE ? row.providerUserId : null,
      createdAt: row.createdAt,
    }));
  }

  /** ACC-21: links a Google identity by id token (ACC-13 checks). */
  async linkGoogle(userId: string, idToken: string) {
    const verified = await this.tokens.verifyGoogle(idToken);
    return this.link(userId, AuthProvider.GOOGLE, verified);
  }

  /** ACC-176: links a Facebook identity (ACC-171 / ACC-172 checks). */
  async linkFacebook(userId: string, token: string, kind: FacebookTokenKind, nonce?: string) {
    const verified = await this.tokens.verifyFacebook(token, kind, nonce);
    return this.link(userId, AuthProvider.FACEBOOK, verified);
  }

  /** ACC-21: links an Apple identity; the authorization code is exchanged as on sign-in (ACC-17). */
  async linkApple(userId: string, identityToken: string, rawNonce: string, authorizationCode?: string) {
    const verified = await this.tokens.verifyApple(identityToken, rawNonce);
    const identity = await this.link(userId, AuthProvider.APPLE, verified);
    if (authorizationCode && verified.audience) {
      await this.memberAuth.storeAppleGrant(verified.subject, authorizationCode, verified.audience);
    }
    return identity;
  }

  /**
   * One identity per provider (ACC-20). Already linked to this user: returned as is.
   * Linked to another user, or this user already has another one of the provider:
   * `IDENTITY_IN_USE`. On the ban list: `ACCOUNT_BANNED` (ACC-72).
   */
  private async link(userId: string, provider: AuthProvider, verified: VerifiedIdentity) {
    const banned = await this.banList.isBanned({
      email: verified.email ? canonicalEmail(verified.email) : null,
      subject: `${provider.toLowerCase()}:${verified.subject}`,
    });
    if (banned) throw new UserError(UserErrorCode.ACCOUNT_BANNED);

    const existing = await this.prisma.identity.findUnique({
      where: { provider_providerUserId: { provider, providerUserId: verified.subject } },
    });
    if (existing && existing.userId !== userId) throw new UserError(UserErrorCode.IDENTITY_IN_USE);
    if (!existing) {
      try {
        await this.prisma.identity.create({
          data: {
            userId,
            provider,
            providerUserId: verified.subject,
            email: verified.email,
            emailVerified: verified.emailVerified,
          },
        });
      } catch (error) {
        if (isUniqueViolation(error)) throw new UserError(UserErrorCode.IDENTITY_IN_USE);
        throw error;
      }
    }
    const rows = await this.myIdentities(userId);
    return rows.find((row) => row.provider === provider)!;
  }

  /** ACC-22: refuses to remove the last identity. Keeps `user.email` in line with ACC-23. */
  async unlinkIdentity(userId: string, identityId: string): Promise<boolean> {
    let revoke: { refreshTokenEnc: string; clientId: string } | null = null;
    await this.prisma.$transaction(async (tx) => {
      // Serialises concurrent unlinks so two of them cannot remove the last two identities.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`identities:${userId}`}))`;
      const identities = await tx.identity.findMany({ where: { userId } });
      const target = identities.find((i) => i.id === identityId);
      if (!target) throw new UserError(UserErrorCode.NOT_FOUND);
      if (identities.length <= 1) throw new UserError(UserErrorCode.LAST_IDENTITY);
      await tx.identity.delete({ where: { id: target.id } });
      const email = contactEmail(identities.filter((i) => i.id !== target.id));
      if (email) await tx.user.update({ where: { id: userId }, data: { email } });
      // No email left (only a phone remains): fall back to the placeholder (ACC-152).
      else if (target.provider !== AuthProvider.PHONE)
        await tx.user.update({ where: { id: userId }, data: { email: phoneUserEmail(userId) } });
      if (target.provider === AuthProvider.PHONE)
        await tx.user.update({ where: { id: userId }, data: { phone: null } });
      if (target.refreshTokenEnc && target.clientId) {
        revoke = { refreshTokenEnc: target.refreshTokenEnc, clientId: target.clientId };
      }
    });
    // An unlinked Apple identity gives the grant back to Apple too (ACC-63).
    if (revoke) await this.deletion.scheduleAppleRevoke(revoke);
    return true;
  }

  /** ACC-47 step 1: OTP to the new address (the auth OTP rules ACC-1..11 apply). */
  async requestEmailChange(userId: string, rawEmail: string, locale: Locale | undefined, ip: string) {
    const email = normalizeEmail(rawEmail);
    if (!isValidEmail(email)) throw new UserError(UserErrorCode.INVALID_EMAIL);
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { locale: true, status: true },
    });
    if (!user || user.status === MemberStatus.DELETED) throw new UserError(UserErrorCode.NOT_FOUND);
    await this.assertAvailable(userId, email);

    const otpLocale = (locale ?? user.locale) === Locale.VI ? 'vi' : 'en';
    const challenge = await this.otp.request(email, otpLocale, ip);
    const pending: PendingEmailChange = { challengeId: challenge.challengeId, email };
    await this.redis.getClient().set(pendingKey(userId), JSON.stringify(pending), 'EX', EMAIL_CHANGE_TTL_S);
    return {
      resendAvailableAt: challenge.resendAvailableAt,
      expiresAt: new Date(Date.now() + EMAIL_CHANGE_TTL_S * 1000),
    };
  }

  /** ACC-47 step 2: replaces (or adds, ACC-48) the email identity and notifies the old address. */
  async confirmEmailChange(userId: string, code: string): Promise<string> {
    const raw = await this.redis.getClient().get(pendingKey(userId));
    if (!raw) throw new UserError(UserErrorCode.OTP_EXPIRED);
    const pending = JSON.parse(raw) as PendingEmailChange;

    // Throws OTP_INVALID / OTP_LOCKED / OTP_EXPIRED with the auth error shape.
    const email = await this.otp.verify(pending.challengeId, code);
    await this.assertAvailable(userId, email);

    let previous: string | null = null;
    let locale = 'en';
    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`identities:${userId}`}))`;
        const user = await tx.user.findUniqueOrThrow({
          where: { id: userId },
          select: { email: true, locale: true },
        });
        locale = user.locale;
        const current = await tx.identity.findUnique({
          where: { userId_provider: { userId, provider: AuthProvider.EMAIL } },
        });
        previous = current?.email ?? user.email;
        if (current) {
          await tx.identity.update({
            where: { id: current.id },
            data: { providerUserId: email, email, emailVerified: true },
          });
        } else {
          await tx.identity.create({
            data: { userId, provider: AuthProvider.EMAIL, providerUserId: email, email, emailVerified: true },
          });
        }
        // ACC-23: the email identity is the contact address.
        await tx.user.update({ where: { id: userId }, data: { email } });
      });
    } catch (error) {
      if (isUniqueViolation(error)) throw new UserError(UserErrorCode.IDENTITY_IN_USE);
      throw error;
    }
    await this.redis.getClient().del(pendingKey(userId));

    if (previous && previous !== email) {
      await this.email
        .sendEmailChangedNotice(previous, locale === Locale.VI ? 'vi' : 'en')
        .catch((error: Error) =>
          this.logger.warn(`email change notice failed userId=${userId}: ${error.message}`),
        );
    }
    this.logger.log(`email_changed userId=${userId}`);
    return email;
  }

  /** ACC-157 / ACC-158 step 1: OTP to the new number (links the first phone, or changes it). */
  async requestPhoneChange(
    userId: string,
    rawPhone: string,
    country: string | undefined,
    locale: Locale | undefined,
    ip: string,
  ) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { locale: true, status: true },
    });
    if (!user || user.status === MemberStatus.DELETED) throw new UserError(UserErrorCode.NOT_FOUND);
    const phone = this.phoneOtp.parse(rawPhone, country);
    await this.assertPhoneAvailable(userId, phone.e164);

    const otpLocale = (locale ?? user.locale) === Locale.VI ? 'vi' : 'en';
    const challenge = await this.phoneOtp.request(phone.e164, undefined, otpLocale, ip);
    const pending: PendingPhoneChange = { challengeId: challenge.challengeId, phone: phone.e164 };
    await this.redis
      .getClient()
      .set(pendingPhoneKey(userId), JSON.stringify(pending), 'EX', EMAIL_CHANGE_TTL_S);
    return {
      resendAvailableAt: challenge.resendAvailableAt,
      expiresAt: new Date(Date.now() + EMAIL_CHANGE_TTL_S * 1000),
    };
  }

  /** ACC-157 / ACC-158 step 2: adds or replaces the phone identity. Returns the new E.164 number. */
  async confirmPhoneChange(userId: string, code: string): Promise<string> {
    const raw = await this.redis.getClient().get(pendingPhoneKey(userId));
    if (!raw) throw new UserError(UserErrorCode.OTP_EXPIRED);
    const pending = JSON.parse(raw) as PendingPhoneChange;

    const phone = await this.phoneOtp.verify(pending.challengeId, code);
    await this.assertPhoneAvailable(userId, phone);
    let previous: string | null = null;
    let locale = 'en';
    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`identities:${userId}`}))`;
        const current = await tx.identity.findUnique({
          where: { userId_provider: { userId, provider: AuthProvider.PHONE } },
        });
        if (current) {
          previous = current.providerUserId;
          await tx.identity.update({ where: { id: current.id }, data: { providerUserId: phone } });
        } else {
          await tx.identity.create({ data: { userId, provider: AuthProvider.PHONE, providerUserId: phone } });
        }
        ({ locale } = await tx.user.update({
          where: { id: userId },
          data: { phone },
          select: { locale: true },
        }));
      });
    } catch (error) {
      if (isUniqueViolation(error)) throw new UserError(UserErrorCode.IDENTITY_IN_USE);
      throw error;
    }
    await this.redis.getClient().del(pendingPhoneKey(userId));
    this.logger.log(`phone_changed userId=${userId}`);
    // ACC-158: a notice to the old number, not awaited so a slow gateway never delays the change.
    if (previous && previous !== phone)
      void this.phoneOtp.sendChangedNotice(previous, phone, locale === Locale.VI ? 'vi' : 'en');
    return phone;
  }

  /** ACC-156 / ACC-157: the number must not be banned or belong to another user. */
  private async assertPhoneAvailable(userId: string, phone: string) {
    if (await this.banList.isBanned({ email: null, subject: null, phone }))
      throw new UserError(UserErrorCode.ACCOUNT_BANNED);
    const owner = await this.prisma.identity.findFirst({
      where: { provider: AuthProvider.PHONE, providerUserId: phone, userId: { not: userId } },
      select: { id: true },
    });
    if (owner) throw new UserError(UserErrorCode.IDENTITY_IN_USE);
  }

  /** ACC-47 / ACC-72: the address must not belong to another user or be on the ban list. */
  private async assertAvailable(userId: string, email: string) {
    if (await this.banList.isBanned({ email: canonicalEmail(email), subject: null })) {
      throw new UserError(UserErrorCode.ACCOUNT_BANNED);
    }
    const [identity, owner] = await Promise.all([
      this.prisma.identity.findFirst({
        where: {
          userId: { not: userId },
          OR: [{ provider: AuthProvider.EMAIL, providerUserId: email }, { email }],
        },
        select: { id: true },
      }),
      this.prisma.user.findFirst({ where: { email, id: { not: userId } }, select: { id: true } }),
    ]);
    if (identity || owner) throw new UserError(UserErrorCode.IDENTITY_IN_USE);
  }
}

/** ACC-23: email identity first, then Google, Apple, Facebook. */
function contactEmail(identities: { provider: string; email: string | null }[]): string | null {
  for (const provider of [
    AuthProvider.EMAIL,
    AuthProvider.GOOGLE,
    AuthProvider.APPLE,
    AuthProvider.FACEBOOK,
  ]) {
    const email = identities.find((i) => i.provider === provider)?.email;
    if (email) return email;
  }
  return null;
}
