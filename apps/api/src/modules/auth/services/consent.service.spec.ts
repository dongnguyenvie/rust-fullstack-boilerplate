import { AuthErrorCode, ConsentDocument } from '@repo/core';
import { createPrismaMock, createRedisServiceFake, type PrismaMock } from '@test/index';
import type { RedisService } from '@core/redis/redis.service';
import type { LegalDocumentsService } from '@modules/app-config/legal-documents.service';
import { ConsentService } from './consent.service';

const current = { termsVersion: '3', privacyVersion: '2' };

describe('ConsentService', () => {
  let prisma: PrismaMock;
  let redis: RedisService;
  let service: ConsentService;
  const legal = { consentVersions: jest.fn() };

  beforeEach(async () => {
    prisma = createPrismaMock();
    redis = createRedisServiceFake();
    legal.consentVersions.mockResolvedValue(current);
    service = new ConsentService(prisma, redis, legal as unknown as LegalDocumentsService);
  });

  describe('assertCurrent', () => {
    it('ACC-25: missing consent is CONSENT_REQUIRED', async () => {
      await expect(service.assertCurrent(undefined)).rejects.toThrow(AuthErrorCode.CONSENT_REQUIRED);
      await expect(service.assertCurrent(null)).rejects.toThrow(AuthErrorCode.CONSENT_REQUIRED);
    });

    it.each([
      { termsVersion: '2', privacyVersion: '2' },
      { termsVersion: '3', privacyVersion: '1' },
    ])('ACC-25: an old version %p is CONSENT_OUTDATED', async (c) => {
      await expect(service.assertCurrent(c)).rejects.toThrow(AuthErrorCode.CONSENT_OUTDATED);
    });

    it('accepts the current versions', async () => {
      await expect(service.assertCurrent(current)).resolves.toBeUndefined();
    });
  });

  describe('hasCurrent', () => {
    it('ACC-27: true only when both documents are accepted at the current version', async () => {
      prisma.consent.count.mockResolvedValue(1);
      await expect(service.hasCurrent('u1')).resolves.toBe(true);
      expect(prisma.consent.count).toHaveBeenCalledWith({
        where: { userId: 'u1', document: ConsentDocument.TERMS, version: '3' },
      });
      expect(prisma.consent.count).toHaveBeenCalledWith({
        where: { userId: 'u1', document: ConsentDocument.PRIVACY, version: '2' },
      });
    });

    it('ACC-27: false when one is missing, and the miss is not cached', async () => {
      prisma.consent.count.mockResolvedValueOnce(1).mockResolvedValueOnce(0);
      await expect(service.hasCurrent('u1')).resolves.toBe(false);
      expect(await redis.getClient().get('auth-consent:u1:3:2')).toBeNull();
    });

    it('caches a positive answer', async () => {
      prisma.consent.count.mockResolvedValue(1);
      await service.hasCurrent('u1');
      prisma.consent.count.mockClear();
      await expect(service.hasCurrent('u1')).resolves.toBe(true);
      expect(prisma.consent.count).not.toHaveBeenCalled();
    });

    it('a new legal version invalidates the cache by key', async () => {
      prisma.consent.count.mockResolvedValue(1);
      await service.hasCurrent('u1');
      legal.consentVersions.mockResolvedValue({ termsVersion: '4', privacyVersion: '2' });
      prisma.consent.count.mockResolvedValue(0);
      await expect(service.hasCurrent('u1')).resolves.toBe(false);
    });

    it('falls back to the database when Redis fails', async () => {
      jest.spyOn(redis, 'getClient').mockImplementation(() => {
        throw new Error('down');
      });
      prisma.consent.count.mockResolvedValue(1);
      await expect(service.hasCurrent('u1')).resolves.toBe(true);
    });
  });

  it('ACC-26: record appends one row per document with the client meta', async () => {
    await service.record('u1', current, {
      ip: '1.1.1.1',
      userAgent: 'ua',
      platform: 'IOS',
      appVersion: '1.0',
    });
    const { data } = prisma.consent.createMany.mock.calls[0]![0] as { data: Record<string, unknown>[] };
    expect(data).toHaveLength(2);
    expect(data).toEqual([
      expect.objectContaining({
        userId: 'u1',
        document: ConsentDocument.TERMS,
        version: '3',
        ip: '1.1.1.1',
        platform: 'IOS',
      }),
      expect.objectContaining({
        userId: 'u1',
        document: ConsentDocument.PRIVACY,
        version: '2',
        appVersion: '1.0',
      }),
    ]);
  });

  it('record writes through a transaction client when given one', async () => {
    const tx = { consent: { createMany: jest.fn() } };
    await service.record('u1', current, { ip: null, userAgent: null }, tx as never);
    expect(tx.consent.createMany).toHaveBeenCalled();
    expect(prisma.consent.createMany).not.toHaveBeenCalled();
  });

  it('ACC-26: accept refuses outdated versions and records current ones', async () => {
    await expect(
      service.accept('u1', { termsVersion: '1', privacyVersion: '2' }, { ip: null, userAgent: null }),
    ).rejects.toThrow(AuthErrorCode.CONSENT_OUTDATED);
    expect(prisma.consent.createMany).not.toHaveBeenCalled();
    await service.accept('u1', current, { ip: null, userAgent: null });
    expect(prisma.consent.createMany).toHaveBeenCalledTimes(1);
  });
});
