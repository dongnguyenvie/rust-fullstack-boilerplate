import { AppConfigErrorCode, LegalDocumentType, Locale } from '@repo/core';
import {
  createPrismaMock,
  createRedisServiceFake,
  createTestingModule,
  TEST_NOW,
  type PrismaMock,
} from '@test/index';
import { CacheService } from '@core/cache/cache.service';
import { PrismaService } from '@core/prisma/prisma.service';
import { RedisService } from '@core/redis/redis.service';
import { AdminAuditAction, AdminAuditEntity } from '@modules/admin/admin-audit-vocabulary';
import { AdminAuditService } from '@modules/admin/services/admin-audit.service';
import { AppConfigError } from './app-config.errors';
import { UNPUBLISHED_LEGAL_VERSION } from './app-config.constants';
import { LegalDocumentsService } from './legal-documents.service';

type LegalRow = {
  id: string;
  type: LegalDocumentType;
  locale: Locale;
  version: string;
  content: string;
  publishedAt: Date;
  publishedById: string | null;
};

function doc(o: Partial<LegalRow> = {}): LegalRow {
  return {
    id: `doc-${o.type ?? 'TERMS'}-${o.locale ?? 'en'}-${o.version ?? '2026-03-01'}`,
    type: LegalDocumentType.TERMS,
    locale: Locale.EN,
    version: '2026-03-01',
    content: '# Terms',
    publishedAt: TEST_NOW,
    publishedById: 'admin-1',
    ...o,
  };
}

const output = (row: LegalRow) => ({
  id: row.id,
  type: row.type,
  locale: row.locale,
  version: row.version,
  content: row.content,
  publishedAt: row.publishedAt,
});

describe('LegalDocumentsService', () => {
  let service: LegalDocumentsService;
  let prisma: PrismaMock;
  /** Latest document per `type:locale`, as `findFirst` ordered by `publishedAt desc` would answer. */
  let latest: Map<string, LegalRow>;
  const audit = { record: jest.fn() };

  const findFirst = () => prisma.legalDocument.findFirst as unknown as jest.Mock;
  const findUnique = () => prisma.legalDocument.findUnique as unknown as jest.Mock;
  const create = () => prisma.legalDocument.create as unknown as jest.Mock;
  const publishLatest = (...rows: LegalRow[]) => rows.forEach((r) => latest.set(`${r.type}:${r.locale}`, r));

  beforeEach(async () => {
    prisma = createPrismaMock();
    latest = new Map();
    audit.record.mockReset().mockResolvedValue(undefined);
    findFirst().mockImplementation(
      async ({ where }: { where: { type: string; locale: string } }) =>
        latest.get(`${where.type}:${where.locale}`) ?? null,
    );
    findUnique().mockResolvedValue(null);
    create().mockImplementation(async ({ data }: { data: Omit<LegalRow, 'id' | 'publishedAt'> }) => {
      const row = doc({ ...data, id: 'new-doc', publishedAt: new Date(Date.now()) });
      publishLatest(row);
      return row;
    });
    const redis = createRedisServiceFake();
    // ioredis-mock instances share one store per host/port: start each test from an empty cache.
    await redis.getClient().flushall();
    const module = await createTestingModule(
      [LegalDocumentsService, CacheService],
      [
        { token: PrismaService, useValue: prisma },
        { token: RedisService, useValue: redis },
        { token: AdminAuditService, useValue: audit },
      ],
    );
    service = module.get(LegalDocumentsService);
  });

  describe('current', () => {
    it('APP-8: returns the latest published document for the type and locale', async () => {
      const vi = doc({ locale: Locale.VI, content: '# Điều khoản' });
      publishLatest(doc(), vi);
      await expect(service.current(LegalDocumentType.TERMS, Locale.VI)).resolves.toEqual(output(vi));
      expect(findFirst()).toHaveBeenCalledWith({
        where: { type: LegalDocumentType.TERMS, locale: Locale.VI },
        orderBy: { publishedAt: 'desc' },
      });
    });

    it('APP-7: falls back to English when the locale has no document of its own', async () => {
      const en = doc({ type: LegalDocumentType.PRIVACY });
      publishLatest(en);
      await expect(service.current(LegalDocumentType.PRIVACY, Locale.VI)).resolves.toEqual(output(en));
    });

    it('ADM-31: answers null when nothing is published, without a second English lookup', async () => {
      await expect(service.current(LegalDocumentType.COMMUNITY_GUIDELINES, Locale.EN)).resolves.toBeNull();
      expect(findFirst()).toHaveBeenCalledTimes(1);
    });
  });

  describe('currentVersions', () => {
    it('APP-21: lists the English version and date of every type, null when unpublished', async () => {
      publishLatest(
        doc({ version: '2026-03-01' }),
        doc({ type: LegalDocumentType.PRIVACY, version: '2026-02-01', locale: Locale.EN }),
      );
      publishLatest(doc({ locale: Locale.VI, version: '2026-09-09' }));
      await expect(service.currentVersions()).resolves.toEqual([
        { type: LegalDocumentType.TERMS, version: '2026-03-01', publishedAt: TEST_NOW },
        { type: LegalDocumentType.PRIVACY, version: '2026-02-01', publishedAt: TEST_NOW },
        { type: LegalDocumentType.COMMUNITY_GUIDELINES, version: null, publishedAt: null },
      ]);
    });

    it('APP-21: serves the cached list (dates restored) without reading the database again', async () => {
      publishLatest(doc());
      const first = await service.currentVersions();
      findFirst().mockClear();
      const second = await service.currentVersions();
      expect(second).toEqual(first);
      expect(second[0]!.publishedAt).toBeInstanceOf(Date);
      expect(findFirst()).not.toHaveBeenCalled();
    });
  });

  describe('consentVersions', () => {
    it('ACC-27: the Terms and Privacy versions a member must accept come from the English documents', async () => {
      publishLatest(doc({ version: 't-3' }), doc({ type: LegalDocumentType.PRIVACY, version: 'p-2' }));
      publishLatest(doc({ type: LegalDocumentType.COMMUNITY_GUIDELINES, version: 'g-9' }));
      await expect(service.consentVersions()).resolves.toEqual({
        termsVersion: 't-3',
        privacyVersion: 'p-2',
      });
    });

    it('ACC-25: before the first publish both versions are "1"', async () => {
      await expect(service.consentVersions()).resolves.toEqual({
        termsVersion: UNPUBLISHED_LEGAL_VERSION,
        privacyVersion: UNPUBLISHED_LEGAL_VERSION,
      });
      expect(UNPUBLISHED_LEGAL_VERSION).toBe('1');
    });

    it('APP-12: Community Guidelines never change the consent versions', async () => {
      publishLatest(doc({ version: 't-1' }), doc({ type: LegalDocumentType.PRIVACY, version: 'p-1' }));
      const before = await service.consentVersions();
      await service.publish('admin-1', {
        type: LegalDocumentType.COMMUNITY_GUIDELINES,
        locale: Locale.EN,
        version: 'g-2',
        content: '# G',
      });
      await expect(service.consentVersions()).resolves.toEqual(before);
    });
  });

  describe('publish', () => {
    const input = {
      type: LegalDocumentType.TERMS,
      locale: Locale.EN,
      version: '2026-11-01',
      content: '# New terms',
    };

    it('APP-8: inserts a new version with its author and returns it', async () => {
      const result = await service.publish('admin-1', input);
      expect(findUnique()).toHaveBeenCalledWith({
        where: { type_locale_version: { type: input.type, locale: input.locale, version: input.version } },
        select: { id: true },
      });
      expect(create()).toHaveBeenCalledWith({ data: { ...input, publishedById: 'admin-1' } });
      expect(result).toMatchObject({ id: 'new-doc', ...input });
    });

    it('APP-11: a new Terms version becomes current, so members must accept it again', async () => {
      publishLatest(
        doc({ version: '2026-03-01' }),
        doc({ type: LegalDocumentType.PRIVACY, version: '2026-03-01' }),
      );
      await expect(service.consentVersions()).resolves.toEqual({
        termsVersion: '2026-03-01',
        privacyVersion: '2026-03-01',
      });
      await service.publish('admin-1', input);
      await expect(service.consentVersions()).resolves.toEqual({
        termsVersion: '2026-11-01',
        privacyVersion: '2026-03-01',
      });
      await expect(service.current(LegalDocumentType.TERMS, Locale.EN)).resolves.toMatchObject({
        version: '2026-11-01',
      });
    });

    it('APP-28: writes the document and its audit event in one transaction', async () => {
      await service.publish('admin-1', input, { ip: '1.2.3.4', userAgent: 'ua' });
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(audit.record).toHaveBeenCalledWith(
        {
          actorId: 'admin-1',
          action: AdminAuditAction.LEGAL_DOCUMENT_PUBLISH,
          entityType: AdminAuditEntity.LEGAL_DOCUMENT,
          entityId: 'new-doc',
          after: { type: input.type, locale: input.locale, version: input.version },
          actorIp: '1.2.3.4',
          userAgent: 'ua',
        },
        prisma,
      );
    });

    it('ADM-31: refuses with VERSION_EXISTS when that type, locale and version is already published', async () => {
      findUnique().mockResolvedValue({ id: 'existing' });
      const error = await service.publish('admin-1', input).catch((e: unknown) => e);
      expect(error).toBeInstanceOf(AppConfigError);
      expect(error).toMatchObject({ code: AppConfigErrorCode.VERSION_EXISTS });
      expect((error as AppConfigError).getStatus()).toBe(400);
      expect(create()).not.toHaveBeenCalled();
      expect(audit.record).not.toHaveBeenCalled();
    });

    it('APP-8: the same version may be published in the other language', async () => {
      await service.publish('admin-1', input);
      await expect(
        service.publish('admin-1', { ...input, locale: Locale.VI, content: '# Điều khoản' }),
      ).resolves.toMatchObject({
        locale: Locale.VI,
        version: input.version,
      });
    });

    it('APP-28: a failed audit write fails the publish and keeps the cached versions', async () => {
      publishLatest(doc({ version: 'old' }));
      await service.currentVersions();
      audit.record.mockRejectedValueOnce(new Error('db down'));
      await expect(service.publish('admin-1', input)).rejects.toThrow('db down');
      await expect(service.consentVersions()).resolves.toMatchObject({ termsVersion: 'old' });
    });

    it('ADM-31: a concurrent publish of the same version (unique violation on create) answers VERSION_EXISTS, not a 500', async () => {
      create().mockRejectedValueOnce(Object.assign(new Error('Unique constraint failed'), { code: 'P2002' }));
      await expect(service.publish('admin-1', input)).rejects.toMatchObject({
        code: AppConfigErrorCode.VERSION_EXISTS,
      });
    });

    it('ADM-31: any other database failure on publish is not reported as VERSION_EXISTS', async () => {
      create().mockRejectedValueOnce(new Error('db down'));
      await expect(service.publish('admin-1', input)).rejects.toThrow('db down');
    });
  });
});
