import { Injectable } from '@nestjs/common';
import { AuthErrorCode, ConsentDocument } from '@repo/core';
import type { ConsentChecker } from '@core/auth/consent.port';
import { PrismaService } from '@core/prisma/prisma.service';
import { RedisService } from '@core/redis/redis.service';
import { LegalDocumentsService } from '@modules/app-config/legal-documents.service';
import { AuthError } from '@core/auth/auth.errors';
import type { ClientMeta } from '@core/auth/session.service';

const CACHE_TTL_S = 300;

export interface ConsentVersions {
  termsVersion: string;
  privacyVersion: string;
}

type ConsentDb = Pick<PrismaService, 'consent'>;

/** Terms / Privacy acceptance (ACC-25 to ACC-27). Current versions come from the published legal documents (app-config). */
@Injectable()
export class ConsentService implements ConsentChecker {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly legal: LegalDocumentsService,
  ) {}

  currentVersions(): Promise<ConsentVersions> {
    return this.legal.consentVersions();
  }

  /** Throws when a would-be new user did not send the current versions. */
  async assertCurrent(consent: ConsentVersions | undefined | null): Promise<void> {
    if (!consent) throw new AuthError(AuthErrorCode.CONSENT_REQUIRED);
    const current = await this.currentVersions();
    if (consent.termsVersion !== current.termsVersion || consent.privacyVersion !== current.privacyVersion) {
      throw new AuthError(AuthErrorCode.CONSENT_OUTDATED);
    }
  }

  /** True when the user has accepted both current versions. */
  async hasCurrent(userId: string): Promise<boolean> {
    const { termsVersion, privacyVersion } = await this.currentVersions();
    const key = `auth-consent:${userId}:${termsVersion}:${privacyVersion}`;
    try {
      if ((await this.redis.getClient().get(key)) === '1') return true;
    } catch {
      // Falls through to the database.
    }
    const [terms, privacy] = await Promise.all([
      this.prisma.consent.count({
        where: { userId, document: ConsentDocument.TERMS, version: termsVersion },
      }),
      this.prisma.consent.count({
        where: { userId, document: ConsentDocument.PRIVACY, version: privacyVersion },
      }),
    ]);
    const ok = terms > 0 && privacy > 0;
    if (ok) {
      try {
        await this.redis.getClient().set(key, '1', 'EX', CACHE_TTL_S);
      } catch {
        // Not cached.
      }
    }
    return ok;
  }

  /** Appends the two acceptance rows (ACC-26). `db` may be a transaction client. */
  async record(
    userId: string,
    consent: ConsentVersions,
    meta: ClientMeta & { platform?: string | null; appVersion?: string | null },
    db: ConsentDb = this.prisma,
  ): Promise<void> {
    const base = {
      userId,
      ip: meta.ip,
      userAgent: meta.userAgent,
      platform: meta.platform ?? null,
      appVersion: meta.appVersion ?? null,
    };
    await db.consent.createMany({
      data: [
        { ...base, document: ConsentDocument.TERMS, version: consent.termsVersion },
        { ...base, document: ConsentDocument.PRIVACY, version: consent.privacyVersion },
      ],
    });
  }

  /** `acceptConsent`: only the current versions can be accepted. */
  async accept(
    userId: string,
    consent: ConsentVersions,
    meta: Parameters<ConsentService['record']>[2],
  ): Promise<void> {
    await this.assertCurrent(consent);
    await this.record(userId, consent, meta);
  }
}
