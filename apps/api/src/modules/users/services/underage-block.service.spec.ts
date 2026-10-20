import { createHmac } from 'crypto';
import { ConfigService } from '@nestjs/config';
import { DAY_MS } from '@repo/core';
import { PrismaService } from '@core/prisma/prisma.service';
import {
  createConfigFake,
  createPrismaMock,
  createTestingModule,
  TEST_NOW,
  useFixedClock,
  useRealClock,
  type PrismaMock,
} from '@test/index';
import { UnderageBlockService } from './underage-block.service';

const SECRET = 'ban-list-secret';
const hmac = (value: string) => createHmac('sha256', SECRET).update(value).digest('hex');

describe('UnderageBlockService', () => {
  let service: UnderageBlockService;
  let prisma: PrismaMock;

  beforeEach(async () => {
    useFixedClock();
    prisma = createPrismaMock();
    const module = await createTestingModule(
      [UnderageBlockService],
      [
        { token: PrismaService, useValue: prisma },
        { token: ConfigService, useValue: createConfigFake({ 'secrets.banList': SECRET }) },
      ],
    );
    service = module.get(UnderageBlockService);
  });

  afterEach(useRealClock);

  const upsertedHashes = () => prisma.underageBlock.upsert.mock.calls.map(([args]) => args.where.valueHash);

  describe('block', () => {
    it('ACC-74 / PRO-4a: upserts the HMAC of the canonical email and provider:sub with a 365-day expiry', async () => {
      await service.block([
        { provider: 'GOOGLE', providerUserId: 'sub-1', email: 'Jo.Hn+tag@GoogleMail.com' },
      ]);
      const expiresAt = new Date(TEST_NOW.getTime() + 365 * DAY_MS);
      expect(prisma.underageBlock.upsert).toHaveBeenCalledWith({
        where: { valueHash: hmac('john@gmail.com') },
        create: { valueHash: hmac('john@gmail.com'), expiresAt },
        update: { expiresAt },
      });
      expect(upsertedHashes()).toEqual([hmac('john@gmail.com'), hmac('google:sub-1')]);
    });

    it('ACC-70: an email identity contributes only its canonical email, not email:<sub>', async () => {
      await service.block([{ provider: 'EMAIL', providerUserId: 'a@x.test', email: 'a@x.test' }]);
      expect(upsertedHashes()).toEqual([hmac('a@x.test')]);
    });

    it('ACC-70 / ACC-175: apple and facebook identities without email hash as apple:<sub> / facebook:<id>', async () => {
      await service.block([
        { provider: 'APPLE', providerUserId: 'apple-sub', email: null },
        { provider: 'FACEBOOK', providerUserId: 'fb-id', email: null },
      ]);
      expect(upsertedHashes()).toEqual([hmac('apple:apple-sub'), hmac('facebook:fb-id')]);
    });

    it('ACC-74 / ACC-156: a phone identity hashes as its bare E.164 number, the ban-list form', async () => {
      await service.block([{ provider: 'PHONE', providerUserId: '+84901234567', email: null }]);
      expect(upsertedHashes()).toEqual([hmac('+84901234567')]);
      expect(upsertedHashes()).not.toContain(hmac('phone:+84901234567'));
    });

    it('ACC-74: tombstone addresses of deleted and phone-only accounts are not identity values', async () => {
      await service.block([{ provider: 'EMAIL', providerUserId: 'x', email: 'phone-u@phone.invalid' }]);
      expect(prisma.underageBlock.upsert).not.toHaveBeenCalled();
    });

    it('ACC-74: the same canonical email on two identities is written once', async () => {
      await service.block([
        { provider: 'EMAIL', providerUserId: 'a', email: 'ann@example.test' },
        { provider: 'GOOGLE', providerUserId: 's', email: 'ANN@example.test' },
      ]);
      expect(upsertedHashes()).toEqual([hmac('ann@example.test'), hmac('google:s')]);
    });

    it('ACC-74: writes through the given transaction client', async () => {
      const tx = createPrismaMock();
      await service.block([{ provider: 'APPLE', providerUserId: 'x', email: null }], tx as never);
      expect(tx.underageBlock.upsert).toHaveBeenCalledTimes(1);
      expect(prisma.underageBlock.upsert).not.toHaveBeenCalled();
    });

    it('ACC-74: no identities writes nothing', async () => {
      await service.block([]);
      expect(prisma.underageBlock.upsert).not.toHaveBeenCalled();
    });
  });

  describe('isBlocked', () => {
    it('PRO-4a: true when an unexpired hash of any identity value is stored', async () => {
      prisma.underageBlock.findFirst.mockResolvedValue({ valueHash: hmac('google:sub-1') } as never);
      await expect(
        service.isBlocked([{ provider: 'GOOGLE', providerUserId: 'sub-1', email: 'a@b.test' }]),
      ).resolves.toBe(true);
      expect(prisma.underageBlock.findFirst).toHaveBeenCalledWith({
        where: { valueHash: { in: [hmac('a@b.test'), hmac('google:sub-1')] }, expiresAt: { gt: TEST_NOW } },
        select: { valueHash: true },
      });
    });

    it('ACC-74: looks a phone up by its bare E.164 hash', async () => {
      prisma.underageBlock.findFirst.mockResolvedValue(null);
      await service.isBlocked([{ provider: 'PHONE', providerUserId: '+84901234567', email: null }]);
      expect(prisma.underageBlock.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { valueHash: { in: [hmac('+84901234567')] }, expiresAt: { gt: TEST_NOW } },
        }),
      );
    });

    it('ACC-74: false when nothing (unexpired) matches', async () => {
      prisma.underageBlock.findFirst.mockResolvedValue(null);
      await expect(
        service.isBlocked([{ provider: 'EMAIL', providerUserId: 'a', email: 'a@b.test' }]),
      ).resolves.toBe(false);
    });

    it('ACC-74: false without querying when there is no identity value', async () => {
      await expect(service.isBlocked([])).resolves.toBe(false);
      expect(prisma.underageBlock.findFirst).not.toHaveBeenCalled();
    });
  });
});
