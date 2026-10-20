import { ConfigService } from '@nestjs/config';
import { MarketingConsentSource, MarketingErrorCode } from '@repo/core';
import { PrismaService } from '@core/prisma/prisma.service';
import {
  createConfigFake,
  createPrismaMock,
  createTestingModule,
  type PrismaMock,
  useFixedClock,
  useRealClock,
  TEST_NOW,
} from '@test/index';
import { MarketingConsentService } from './marketing-consent.service';
import { UnsubscribeTokenService, emailHash } from './unsubscribe-token.service';

const USER_ID = '0192f6a0-0000-7000-8000-000000000001';
const META = { ip: '203.0.113.7', userAgent: 'jest' };

const consentRow = (optIn: boolean, source = MarketingConsentSource.SETTINGS) =>
  ({ userId: USER_ID, optIn, source, changedAt: TEST_NOW }) as never;

describe('MarketingConsentService', () => {
  let service: MarketingConsentService;
  let tokens: UnsubscribeTokenService;
  let prisma: PrismaMock;

  beforeEach(async () => {
    useFixedClock();
    prisma = createPrismaMock();
    const module = await createTestingModule(
      [MarketingConsentService, UnsubscribeTokenService],
      [
        { token: PrismaService, useValue: prisma },
        { token: ConfigService, useValue: createConfigFake({ 'secrets.marketingUnsubscribe': 'secret' }) },
      ],
    );
    service = module.get(MarketingConsentService);
    tokens = module.get(UnsubscribeTokenService);
  });

  afterEach(useRealClock);

  describe('state (MKT-1)', () => {
    it('MKT-1: a member with no consent row is opted out', async () => {
      prisma.marketingConsent.findUnique.mockResolvedValue(null);
      expect(await service.state(USER_ID)).toEqual({ optIn: false, changedAt: null, source: null });
    });

    it('MKT-1: returns the stored state', async () => {
      prisma.marketingConsent.findUnique.mockResolvedValue(
        consentRow(true, MarketingConsentSource.ONBOARDING),
      );
      expect(await service.state(USER_ID)).toEqual({
        optIn: true,
        changedAt: TEST_NOW,
        source: MarketingConsentSource.ONBOARDING,
      });
    });
  });

  describe('set (MKT-2, MKT-3)', () => {
    it('MKT-2: opting in writes the state and appends a history event with ip and user agent', async () => {
      prisma.marketingConsent.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce(consentRow(true));
      const state = await service.set(USER_ID, true, MarketingConsentSource.SETTINGS, META);

      expect(prisma.marketingConsent.upsert).toHaveBeenCalledWith({
        where: { userId: USER_ID },
        create: {
          userId: USER_ID,
          optIn: true,
          source: MarketingConsentSource.SETTINGS,
          changedAt: TEST_NOW,
        },
        update: { optIn: true, source: MarketingConsentSource.SETTINGS, changedAt: TEST_NOW },
      });
      expect(prisma.marketingConsentEvent.create).toHaveBeenCalledWith({
        data: {
          userId: USER_ID,
          optIn: true,
          source: MarketingConsentSource.SETTINGS,
          ip: META.ip,
          userAgent: META.userAgent,
          createdAt: TEST_NOW,
        },
      });
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(state.optIn).toBe(true);
    });

    it('MKT-2: opting out of an existing opt-in records the change, without meta', async () => {
      prisma.marketingConsent.findUnique
        .mockResolvedValueOnce(consentRow(true))
        .mockResolvedValueOnce(consentRow(false));
      await service.set(USER_ID, false, MarketingConsentSource.SETTINGS);
      expect(prisma.marketingConsentEvent.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ optIn: false, ip: null, userAgent: null }),
      });
    });

    it('MKT-3: no-op when the state already matches', async () => {
      prisma.marketingConsent.findUnique.mockResolvedValue(consentRow(true));
      await service.set(USER_ID, true, MarketingConsentSource.SETTINGS);
      expect(prisma.$transaction).not.toHaveBeenCalled();
      expect(prisma.marketingConsentEvent.create).not.toHaveBeenCalled();
    });

    it('MKT-3: opting out with no row adds no history (the default is already out)', async () => {
      prisma.marketingConsent.findUnique.mockResolvedValue(null);
      expect(await service.set(USER_ID, false, MarketingConsentSource.ONE_CLICK)).toEqual({
        optIn: false,
        changedAt: null,
        source: null,
      });
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });
  });

  describe('unsubscribe (MKT-14..16)', () => {
    it('MKT-16: an invalid token throws INVALID_UNSUBSCRIBE_TOKEN', async () => {
      await expect(
        service.unsubscribe('nope', MarketingConsentSource.UNSUBSCRIBE_LINK),
      ).rejects.toMatchObject({
        code: MarketingErrorCode.INVALID_UNSUBSCRIBE_TOKEN,
      });
      expect(prisma.user.findUnique).not.toHaveBeenCalled();
    });

    it('MKT-13: a test-send token is accepted and changes nothing', async () => {
      expect(
        await service.unsubscribe(tokens.sign('test-campaign-1'), MarketingConsentSource.UNSUBSCRIBE_LINK),
      ).toBe(true);
      expect(prisma.user.findUnique).not.toHaveBeenCalled();
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('MKT-15: opts the member out with the given source', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: USER_ID } as never);
      prisma.marketingConsent.findUnique.mockResolvedValue(consentRow(true));
      expect(await service.unsubscribe(tokens.sign(USER_ID), MarketingConsentSource.ONE_CLICK, META)).toBe(
        true,
      );
      expect(prisma.marketingConsent.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          update: expect.objectContaining({ optIn: false, source: MarketingConsentSource.ONE_CLICK }),
        }),
      );
    });

    it('MKT-15: a token for a member that no longer exists still succeeds', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      expect(await service.unsubscribe(tokens.sign(USER_ID), MarketingConsentSource.UNSUBSCRIBE_LINK)).toBe(
        true,
      );
      expect(prisma.marketingConsent.findUnique).not.toHaveBeenCalled();
    });
  });

  describe('isSuppressed (MKT-18)', () => {
    it('MKT-18: looks the address up by its hash', async () => {
      prisma.emailSuppression.findUnique
        .mockResolvedValueOnce({ emailHash: 'x' } as never)
        .mockResolvedValueOnce(null);
      expect(await service.isSuppressed(' Ana@Example.com')).toBe(true);
      expect(prisma.emailSuppression.findUnique).toHaveBeenCalledWith({
        where: { emailHash: emailHash('ana@example.com') },
      });
      expect(await service.isSuppressed('bo@example.com')).toBe(false);
    });
  });

  describe('handleProviderEvent (MKT-17, MKT-18)', () => {
    it('MKT-17: an open marks the delivery opened once', async () => {
      await service.handleProviderEvent({ type: 'open', messageId: '<m1>' });
      expect(prisma.campaignDelivery.updateMany).toHaveBeenCalledWith({
        where: { messageId: '<m1>', openedAt: null },
        data: { openedAt: TEST_NOW },
      });
    });

    it('MKT-17: an open without a message id is ignored', async () => {
      await service.handleProviderEvent({ type: 'open' });
      expect(prisma.campaignDelivery.updateMany).not.toHaveBeenCalled();
    });

    it('MKT-18: a bounce suppresses the hashed address and opts the member out (BOUNCE)', async () => {
      prisma.user.findFirst.mockResolvedValue({ id: USER_ID } as never);
      prisma.marketingConsent.findUnique.mockResolvedValue(consentRow(true));
      await service.handleProviderEvent({ type: 'bounce', email: ' Ana@Example.com ' });

      const hash = emailHash('ana@example.com');
      expect(prisma.emailSuppression.upsert).toHaveBeenCalledWith({
        where: { emailHash: hash },
        create: { emailHash: hash, reason: MarketingConsentSource.BOUNCE },
        update: {},
      });
      expect(prisma.user.findFirst).toHaveBeenCalledWith({
        where: { email: { equals: 'ana@example.com', mode: 'insensitive' } },
        select: { id: true },
      });
      expect(prisma.marketingConsent.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          update: expect.objectContaining({ optIn: false, source: MarketingConsentSource.BOUNCE }),
        }),
      );
    });

    it('MKT-18: a complaint for an unknown address still suppresses it', async () => {
      prisma.user.findFirst.mockResolvedValue(null);
      await service.handleProviderEvent({ type: 'complaint', email: 'gone@example.com' });
      expect(prisma.emailSuppression.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          create: { emailHash: emailHash('gone@example.com'), reason: MarketingConsentSource.COMPLAINT },
        }),
      );
      expect(prisma.marketingConsent.upsert).not.toHaveBeenCalled();
    });

    it('MKT-18: without an email, resolves the address from the delivery by message id', async () => {
      prisma.campaignDelivery.findFirst.mockResolvedValue({ userId: USER_ID } as never);
      prisma.user.findUnique.mockResolvedValue({ email: 'Ana@Example.com' } as never);
      prisma.user.findFirst.mockResolvedValue(null);
      await service.handleProviderEvent({ type: 'complaint', messageId: '<m1>' });
      expect(prisma.campaignDelivery.findFirst).toHaveBeenCalledWith({
        where: { messageId: '<m1>' },
        select: { userId: true },
      });
      expect(prisma.emailSuppression.upsert).toHaveBeenCalledWith(
        expect.objectContaining({ where: { emailHash: emailHash('ana@example.com') } }),
      );
    });

    it.each([
      ['no email, no message id', { type: 'bounce' as const }, false],
      ['unknown message id', { type: 'bounce' as const, messageId: '<x>' }, false],
      ['delivery whose member is gone', { type: 'bounce' as const, messageId: '<x>' }, true],
    ])('MKT-18: does nothing when no address can be found (%s)', async (_label, event, hasDelivery) => {
      prisma.campaignDelivery.findFirst.mockResolvedValue(
        hasDelivery ? ({ userId: USER_ID } as never) : null,
      );
      prisma.user.findUnique.mockResolvedValue(null);
      await service.handleProviderEvent(event);
      expect(prisma.emailSuppression.upsert).not.toHaveBeenCalled();
    });
  });

  it('MKT-6: the purge drops consent, its history and deliveries in one transaction', async () => {
    await service.onUserPurged({ userId: USER_ID } as never);
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    for (const model of [prisma.marketingConsent, prisma.marketingConsentEvent, prisma.campaignDelivery]) {
      expect(model.deleteMany).toHaveBeenCalledWith({ where: { userId: USER_ID } });
    }
    expect(prisma.emailSuppression.deleteMany).not.toHaveBeenCalled();
  });
});
