import { createHash } from 'crypto';
import { ConfigService } from '@nestjs/config';
import { AuthProvider, ContactKind, SafetyErrorCode } from '@repo/core';
import { PrismaService } from '@core/prisma/prisma.service';
import { createConfigFake, createPrismaMock, createTestingModule, type PrismaMock } from '@test/index';
import { CONTACT_BLOCK_RULES } from '../safety.constants';
import { ContactBlocksService } from './contact-blocks.service';

const PEPPER = 'test-pepper';
const OWNER = 'aaaaaaaa-0000-4000-8000-000000000001';
const sha = (kind: string, value: string) =>
  createHash('sha256').update(`${PEPPER}:${kind}:${value}`).digest('hex');

describe('ContactBlocksService', () => {
  let service: ContactBlocksService;
  let prisma: PrismaMock;

  beforeEach(async () => {
    prisma = createPrismaMock();
    const module = await createTestingModule(
      [ContactBlocksService],
      [
        { token: PrismaService, useValue: prisma },
        { token: ConfigService, useValue: createConfigFake({ 'secrets.contactBlockPepper': PEPPER }) },
      ],
    );
    service = module.get(ContactBlocksService);
    prisma.contactBlock.aggregate.mockResolvedValue({
      _count: { _all: 0 },
      _max: { createdAt: null },
    } as never);
    prisma.$queryRaw.mockResolvedValue([]);
  });

  it('hands out the pepper with its version and the hash cap (SAF-49, SAF-50)', () => {
    expect(service.blockConfig()).toEqual({
      pepper: PEPPER,
      pepperVersion: CONTACT_BLOCK_RULES.pepperVersion,
      maxHashes: CONTACT_BLOCK_RULES.maxHashes,
    });
  });

  it('hashes as lower-case hex SHA-256 of "<pepper>:<kind>:<value>" (SAF-49)', () => {
    const hash = service.hash(ContactKind.PHONE, '+84901234567');
    expect(hash).toBe(sha(ContactKind.PHONE, '+84901234567'));
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
  });

  describe('sync', () => {
    const hashes = [
      { kind: ContactKind.PHONE, hash: 'a'.repeat(64) },
      { kind: ContactKind.PHONE, hash: 'a'.repeat(64) },
      { kind: ContactKind.EMAIL, hash: 'a'.repeat(64) },
    ];

    it('replaces the whole set with duplicates collapsed (SAF-50, SAF-52)', async () => {
      const syncedAt = new Date();
      prisma.contactBlock.aggregate.mockResolvedValue({
        _count: { _all: 2 },
        _max: { createdAt: syncedAt },
      } as never);
      const summary = await service.sync(OWNER, {
        pepperVersion: CONTACT_BLOCK_RULES.pepperVersion,
        hashes,
      } as never);
      expect(prisma.contactBlock.deleteMany).toHaveBeenCalledWith({ where: { ownerId: OWNER } });
      expect(prisma.contactBlock.createMany).toHaveBeenCalledWith({
        data: [
          {
            ownerId: OWNER,
            kind: ContactKind.PHONE,
            hash: 'a'.repeat(64),
            pepperVersion: CONTACT_BLOCK_RULES.pepperVersion,
          },
          {
            ownerId: OWNER,
            kind: ContactKind.EMAIL,
            hash: 'a'.repeat(64),
            pepperVersion: CONTACT_BLOCK_RULES.pepperVersion,
          },
        ],
      });
      expect(summary).toEqual({ count: 2, syncedAt, pepperVersion: CONTACT_BLOCK_RULES.pepperVersion });
    });

    it('rejects a stale pepper version with PEPPER_OUTDATED (SAF-56)', async () => {
      await expect(service.sync(OWNER, { pepperVersion: '0', hashes } as never)).rejects.toMatchObject({
        code: SafetyErrorCode.PEPPER_OUTDATED,
      });
      expect(prisma.contactBlock.deleteMany).not.toHaveBeenCalled();
    });

    it('rejects more than 5000 hashes with INVALID_HASHES (SAF-50)', async () => {
      const many = Array.from({ length: CONTACT_BLOCK_RULES.maxHashes + 1 }, (_, i) => ({
        kind: ContactKind.EMAIL,
        hash: i.toString(16).padStart(64, '0'),
      }));
      await expect(
        service.sync(OWNER, { pepperVersion: CONTACT_BLOCK_RULES.pepperVersion, hashes: many } as never),
      ).rejects.toMatchObject({ code: SafetyErrorCode.INVALID_HASHES });
    });
  });

  it('summary of an empty set has no sync time or version (SAF-55)', async () => {
    await expect(service.summary(OWNER)).resolves.toEqual({ count: 0, syncedAt: null, pepperVersion: null });
  });

  it('removeAll deletes the whole set (SAF-52)', async () => {
    await expect(service.removeAll(OWNER)).resolves.toBe(true);
    expect(prisma.contactBlock.deleteMany).toHaveBeenCalledWith({ where: { ownerId: OWNER } });
  });

  describe('refreshStale', () => {
    it('indexes the account email, identity emails and phone identities, skipping .invalid tombstones (SAF-51, SAF-54)', async () => {
      prisma.$queryRaw.mockResolvedValueOnce([{ id: OWNER }]);
      prisma.user.findUnique.mockResolvedValue({ email: ' Lan@Example.com ' } as never);
      prisma.identity.findMany.mockResolvedValue([
        { provider: AuthProvider.GOOGLE, providerUserId: 'g1', email: 'lan@example.com' },
        { provider: AuthProvider.APPLE, providerUserId: 'a1', email: 'deleted-1@purged.invalid' },
        { provider: AuthProvider.PHONE, providerUserId: '+84901234567', email: null },
      ] as never);

      await service.refreshStale(10, OWNER);

      expect(prisma.contactIdentityHash.deleteMany).toHaveBeenCalledWith({ where: { userId: OWNER } });
      expect(prisma.contactIdentityHash.createMany).toHaveBeenCalledWith({
        data: [
          {
            userId: OWNER,
            kind: ContactKind.EMAIL,
            hash: sha(ContactKind.EMAIL, 'lan@example.com'),
            pepperVersion: '1',
          },
          {
            userId: OWNER,
            kind: ContactKind.PHONE,
            hash: sha(ContactKind.PHONE, '+84901234567'),
            pepperVersion: '1',
          },
        ],
        skipDuplicates: true,
      });
      expect(prisma.contactIndexState.upsert).toHaveBeenCalledWith(
        expect.objectContaining({ where: { userId: OWNER }, create: { userId: OWNER, pepperVersion: '1' } }),
      );
    });

    it('does nothing when no member is stale', async () => {
      await service.refreshStale(10);
      expect(prisma.contactIdentityHash.createMany).not.toHaveBeenCalled();
    });
  });

  it('excludedUserIds refreshes the viewer and a batch first, then returns both directions (SAF-51, SAF-54)', async () => {
    prisma.$queryRaw
      .mockResolvedValueOnce([]) // viewer refresh
      .mockResolvedValueOnce([]) // batch refresh
      .mockResolvedValueOnce([{ id: 'u2' }, { id: 'u3' }]);
    await expect(service.excludedUserIds(OWNER)).resolves.toEqual(['u2', 'u3']);
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(3);
  });

  describe('onPurged', () => {
    it('deletes the member hashes, index rows and state (SAF-52, ACC-61)', async () => {
      await service.onPurged({ userId: OWNER } as never);
      expect(prisma.contactBlock.deleteMany).toHaveBeenCalledWith({ where: { ownerId: OWNER } });
      expect(prisma.contactIdentityHash.deleteMany).toHaveBeenCalledWith({ where: { userId: OWNER } });
      expect(prisma.contactIndexState.deleteMany).toHaveBeenCalledWith({ where: { userId: OWNER } });
    });

    it('swallows a failure', async () => {
      prisma.$transaction.mockRejectedValueOnce(new Error('db down'));
      await expect(service.onPurged({ userId: OWNER } as never)).resolves.toBeUndefined();
    });
  });
});
