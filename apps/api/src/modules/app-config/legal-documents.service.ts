import { Injectable } from '@nestjs/common';
import { AppConfigErrorCode, LegalDocumentType, Locale } from '@repo/core';
import { CacheService } from '@core/cache/cache.service';
import { PrismaService } from '@core/prisma/prisma.service';
import { isUniqueViolation } from '@shared/utils/unique-violation.util';
import { AdminAuditService } from '@modules/admin/services/admin-audit.service';
import { AdminAuditAction, AdminAuditEntity } from '@modules/admin/admin-audit-vocabulary';
import { DEFAULT_LEGAL_LOCALE, UNPUBLISHED_LEGAL_VERSION } from './app-config.constants';

import { AppConfigError } from './app-config.errors';
import type { AdminPublishLegalDocumentInput } from './dtos/admin-publish-legal-document.input';
import type { LegalDocumentModel, LegalDocumentVersion } from './dtos/legal-document.dto';

const VERSIONS_CACHE_KEY = 'legal:versions';
const VERSIONS_CACHE_TTL_S = 300;

export interface ConsentVersions {
  termsVersion: string;
  privacyVersion: string;
}

/** Versioned legal documents (APP-8..14). Publishing inserts a row; the latest `published_at` is current. */
@Injectable()
export class LegalDocumentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: CacheService,
    private readonly audit: AdminAuditService,
  ) {}

  /** The current document in `locale`, falling back to English when that locale has none (APP-7). */
  async current(type: LegalDocumentType, locale: Locale): Promise<LegalDocumentModel | null> {
    const row =
      (await this.latest(type, locale)) ??
      (locale === DEFAULT_LEGAL_LOCALE ? null : await this.latest(type, DEFAULT_LEGAL_LOCALE));
    return row ? toOutput(row) : null;
  }

  /** Current version of each type; the English document decides, both languages being published together. */
  async currentVersions(): Promise<LegalDocumentVersion[]> {
    const cached =
      await this.cache.get<
        Array<{ type: LegalDocumentType; version: string | null; publishedAt: string | null }>
      >(VERSIONS_CACHE_KEY);
    if (cached)
      return cached.map((v) => ({ ...v, publishedAt: v.publishedAt ? new Date(v.publishedAt) : null }));
    const versions = await Promise.all(
      Object.values(LegalDocumentType).map(async (type) => {
        const row = await this.latest(type, DEFAULT_LEGAL_LOCALE);
        return { type, version: row?.version ?? null, publishedAt: row?.publishedAt ?? null };
      }),
    );
    await this.cache.set(VERSIONS_CACHE_KEY, versions, { ttl: VERSIONS_CACHE_TTL_S, tags: ['legal'] });
    return versions;
  }

  /** Terms and Privacy versions a member must have accepted (ACC-25..27). Before the first publish both are `1`. */
  async consentVersions(): Promise<ConsentVersions> {
    const versions = await this.currentVersions();
    const find = (type: LegalDocumentType) =>
      versions.find((v) => v.type === type)?.version ?? UNPUBLISHED_LEGAL_VERSION;
    return { termsVersion: find(LegalDocumentType.TERMS), privacyVersion: find(LegalDocumentType.PRIVACY) };
  }

  async publish(
    actorId: string,
    input: AdminPublishLegalDocumentInput,
    meta: { ip?: string | null; userAgent?: string | null } = {},
  ) {
    const exists = await this.prisma.legalDocument.findUnique({
      where: { type_locale_version: { type: input.type, locale: input.locale, version: input.version } },
      select: { id: true },
    });
    if (exists) throw new AppConfigError(AppConfigErrorCode.VERSION_EXISTS);

    // The check above answers the common case; the unique key answers a concurrent publish of the same version.
    const row = await this.prisma
      .$transaction(async (tx) => {
        const created = await tx.legalDocument.create({
          data: {
            type: input.type,
            locale: input.locale,
            version: input.version,
            content: input.content,
            publishedById: actorId,
          },
        });
        await this.audit.record(
          {
            actorId,
            action: AdminAuditAction.LEGAL_DOCUMENT_PUBLISH,
            entityType: AdminAuditEntity.LEGAL_DOCUMENT,
            entityId: created.id,
            after: { type: input.type, locale: input.locale, version: input.version },
            actorIp: meta.ip,
            userAgent: meta.userAgent,
          },
          tx,
        );
        return created;
      })
      .catch((error: unknown) => {
        if (isUniqueViolation(error)) throw new AppConfigError(AppConfigErrorCode.VERSION_EXISTS);
        throw error;
      });
    await this.cache.invalidateByTags('legal');
    return toOutput(row);
  }

  private latest(type: LegalDocumentType, locale: Locale) {
    return this.prisma.legalDocument.findFirst({ where: { type, locale }, orderBy: { publishedAt: 'desc' } });
  }
}

function toOutput(row: {
  id: string;
  type: string;
  locale: string;
  version: string;
  content: string;
  publishedAt: Date;
}): LegalDocumentModel {
  return {
    id: row.id,
    type: row.type as LegalDocumentType,
    locale: row.locale as Locale,
    version: row.version,
    content: row.content,
    publishedAt: row.publishedAt,
  };
}
