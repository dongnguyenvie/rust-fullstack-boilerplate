import { ConfigService } from '@nestjs/config';
import { createHmac } from 'crypto';
import { AuthProvider } from '@repo/core';
import { PrismaService } from '@core/prisma/prisma.service';
import { UnderageBlockService } from '@modules/users/services/underage-block.service';
import {
  buildBanEntry,
  buildUser,
  createConfigFake,
  createPrismaMock,
  createTestingModule,
  type PrismaMock,
} from '@test/index';
import { BanEntryKind } from '../moderation.constants';
import { ModerationBanListChecker } from './ban-list.checker';

const SECRET = 'test-ban-list-secret';
const hmac = (value: string) => createHmac('sha256', SECRET).update(value).digest('hex');

describe('ModerationBanListChecker', () => {
  let checker: ModerationBanListChecker;
  let underage: UnderageBlockService;
  let prisma: PrismaMock;

  beforeEach(async () => {
    prisma = createPrismaMock();
    const module = await createTestingModule(
      [ModerationBanListChecker, UnderageBlockService],
      [
        { token: PrismaService, useValue: prisma },
        { token: ConfigService, useValue: createConfigFake({ 'secrets.banList': SECRET }) },
      ],
    );
    checker = module.get(ModerationBanListChecker);
    underage = module.get(UnderageBlockService);
  });

  it('ACC-70: hashes are HMAC-SHA256 with the ban-list secret, never the raw value', () => {
    expect(checker.hash('a@example.com')).toBe(hmac('a@example.com'));
    expect(checker.hash('a@example.com')).not.toContain('example');
  });

  describe('valuesOf', () => {
    it('ACC-70: the canonical account email, each identity email and each provider subject, without duplicates', async () => {
      const user = buildUser({ email: 'Jane.Doe+dating@GoogleMail.com' });
      prisma.user.findUnique.mockResolvedValue(user);
      prisma.identity.findMany.mockResolvedValue([
        { provider: AuthProvider.GOOGLE, providerUserId: 'g-123', email: 'janedoe@gmail.com' },
        { provider: AuthProvider.APPLE, providerUserId: 'a-456', email: null },
        {
          provider: AuthProvider.EMAIL,
          providerUserId: 'jane.doe@googlemail.com',
          email: 'jane.doe@googlemail.com',
        },
      ] as never);

      const values = await checker.valuesOf(user.id);

      expect(values).toEqual([
        { kind: BanEntryKind.EMAIL, valueHash: hmac('janedoe@gmail.com') },
        { kind: BanEntryKind.PROVIDER_SUBJECT, valueHash: hmac('google:g-123') },
        { kind: BanEntryKind.PROVIDER_SUBJECT, valueHash: hmac('apple:a-456') },
      ]);
    });

    it('ACC-156: a phone identity is hashed as its E.164 number with kind PHONE', async () => {
      prisma.user.findUnique.mockResolvedValue(buildUser({ email: 'phone-x@phone.invalid' }));
      prisma.identity.findMany.mockResolvedValue([
        { provider: AuthProvider.PHONE, providerUserId: '+84901234567', email: null },
      ] as never);

      expect(await checker.valuesOf('u')).toEqual([
        { kind: BanEntryKind.PHONE, valueHash: hmac('+84901234567') },
      ]);
    });

    it('skips tombstone addresses of deleted and phone-only accounts', async () => {
      prisma.user.findUnique.mockResolvedValue(buildUser({ email: 'deleted-u@deleted.invalid' }));
      prisma.identity.findMany.mockResolvedValue([]);
      expect(await checker.valuesOf('u')).toEqual([]);
    });

    it('reads through the given transaction', async () => {
      const tx = createPrismaMock();
      tx.user.findUnique.mockResolvedValue(null);
      tx.identity.findMany.mockResolvedValue([]);
      await checker.valuesOf('u', tx);
      expect(tx.identity.findMany).toHaveBeenCalled();
      expect(prisma.identity.findMany).not.toHaveBeenCalled();
    });
  });

  describe('hashRaw (MOD-23)', () => {
    it('canonicalises an email like a sign-in check (ACC-73)', () => {
      expect(checker.hashRaw(BanEntryKind.EMAIL, '  J.a.n.e+x@gmail.com ')).toBe(hmac('jane@gmail.com'));
    });

    it('lower-cases the provider prefix of a subject and keeps the subject as given', () => {
      expect(checker.hashRaw(BanEntryKind.PROVIDER_SUBJECT, 'Google:AbC')).toBe(hmac('google:AbC'));
      expect(checker.hashRaw(BanEntryKind.PROVIDER_SUBJECT, 'nocolon')).toBe(hmac('nocolon'));
    });

    it('ACC-156: keeps only `+` and digits of a phone', () => {
      expect(checker.hashRaw(BanEntryKind.PHONE, '+84 (90) 123-4567')).toBe(hmac('+84901234567'));
    });
  });

  describe('isBanned / findEntry (ACC-71)', () => {
    it('looks up the hashes of the canonical email, the subject and the phone, oldest entry first', async () => {
      const entry = buildBanEntry({ userId: 'u', actionId: 'a' });
      prisma.banEntry.findFirst.mockResolvedValue(entry);

      await expect(
        checker.isBanned({ email: 'Jane+x@Example.com', subject: 'google:g-1', phone: '+8490' }),
      ).resolves.toBe(true);

      expect(prisma.banEntry.findFirst).toHaveBeenCalledWith({
        where: { valueHash: { in: [hmac('jane@example.com'), hmac('google:g-1'), hmac('+8490')] } },
        orderBy: { createdAt: 'asc' },
        select: { id: true, userId: true, actionId: true, reason: true },
      });
    });

    it('is not banned without a hit, and does not query without any value', async () => {
      prisma.banEntry.findFirst.mockResolvedValue(null);
      await expect(checker.isBanned({ email: 'a@b.c', subject: null })).resolves.toBe(false);
      prisma.banEntry.findFirst.mockClear();
      await expect(checker.findEntry({ email: null, subject: null })).resolves.toBeNull();
      expect(prisma.banEntry.findFirst).not.toHaveBeenCalled();
    });
  });

  describe('matches the underage block (ACC-74)', () => {
    /** The hashes the underage block writes for these identities. */
    const underageHashes = async (
      identities: { provider: string; providerUserId: string; email: string | null }[],
    ) => {
      const tx = createPrismaMock();
      await underage.block(identities, tx);
      return tx.underageBlock.upsert.mock.calls.map(([args]) => args.where.valueHash);
    };

    it('hashes an email and a Google / Apple subject the same way as the ban list', async () => {
      const identities = [
        { provider: AuthProvider.GOOGLE, providerUserId: 'g-123', email: 'Jane.Doe+x@gmail.com' },
        { provider: AuthProvider.APPLE, providerUserId: 'a-456', email: null },
      ];
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.identity.findMany.mockResolvedValue(identities as never);

      const banHashes = (await checker.valuesOf('u')).map((v) => v.valueHash);

      expect(new Set(await underageHashes(identities))).toEqual(new Set(banHashes));
    });

    it('ACC-74 / ACC-156: a phone identity hashes the same in the underage block as in the ban list', async () => {
      const identities = [{ provider: AuthProvider.PHONE, providerUserId: '+84901234567', email: null }];
      prisma.user.findUnique.mockResolvedValue(buildUser({ email: 'phone-u@phone.invalid' }));
      prisma.identity.findMany.mockResolvedValue(identities as never);

      const banValues = await checker.valuesOf('u');

      expect(banValues).toEqual([{ kind: BanEntryKind.PHONE, valueHash: hmac('+84901234567') }]);
      expect(await underageHashes(identities)).toEqual(banValues.map((v) => v.valueHash));
    });

    it('ACC-74: an underage-blocked phone is found by the sign-in check and an admin-typed entry', async () => {
      const [blocked] = await underageHashes([
        { provider: AuthProvider.PHONE, providerUserId: '+84901234567', email: null },
      ]);
      expect(checker.hashRaw(BanEntryKind.PHONE, ' +84 901-234-567 ')).toBe(blocked);

      prisma.banEntry.findFirst.mockResolvedValue(buildBanEntry());
      await checker.isBanned({ email: null, subject: null, phone: '+84901234567' });
      expect(prisma.banEntry.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({ where: { valueHash: { in: [blocked] } } }),
      );
    });
  });
});
