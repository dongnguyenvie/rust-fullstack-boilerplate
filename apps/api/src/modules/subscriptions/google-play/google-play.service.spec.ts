import { ConfigService } from '@nestjs/config';
import { StoreEnvironment, StoreOfferType, StoreTransactionStatus, SubscriptionErrorCode } from '@repo/core';
import { createConfigFake, createTestingModule, TEST_NOW, useFixedClock, useRealClock } from '@test/index';
import { GooglePlayService } from './google-play.service';
import type { PlaySubscriptionPurchaseV2 } from './google-play.types';

const mockRequest = jest.fn();
const mockGetClient = jest.fn();
const mockVerifyIdToken = jest.fn();

jest.mock('google-auth-library', () => ({
  GoogleAuth: jest.fn().mockImplementation(() => ({ getClient: mockGetClient })),
  OAuth2Client: jest.fn().mockImplementation(() => ({ verifyIdToken: mockVerifyIdToken })),
}));

const CONFIG = {
  packageName: 'app.heartflint',
  serviceAccount: JSON.stringify({ client_email: 'sa@x.iam.gserviceaccount.com' }),
  pubsubAudience: 'https://api.heartflint.app/webhooks/google-play',
  pubsubServiceAccountEmail: 'Pubsub@x.iam.gserviceaccount.com',
};
const API = 'https://androidpublisher.googleapis.com/androidpublisher/v3/applications/app.heartflint';

const LATER = new Date(TEST_NOW.getTime() + 86_400_000).toISOString();
const EARLIER = new Date(TEST_NOW.getTime() - 86_400_000).toISOString();

function purchase(
  overrides: Partial<PlaySubscriptionPurchaseV2> = {},
  line: Record<string, unknown> = {},
): PlaySubscriptionPurchaseV2 {
  return {
    startTime: '2026-03-01T00:00:00.000Z',
    subscriptionState: 'SUBSCRIPTION_STATE_ACTIVE',
    latestOrderId: 'GPA.1',
    acknowledgementState: 'ACKNOWLEDGEMENT_STATE_PENDING',
    externalAccountIdentifiers: { obfuscatedExternalAccountId: 'user-1' },
    lineItems: [
      { productId: 'hf_gold_1m', expiryTime: LATER, autoRenewingPlan: { autoRenewEnabled: true }, ...line },
    ],
    ...overrides,
  };
}

async function make(config: Partial<typeof CONFIG> = CONFIG) {
  const module = await createTestingModule(
    [GooglePlayService],
    [{ token: ConfigService, useValue: createConfigFake({ googlePlay: config }) }],
  );
  return module.get(GooglePlayService);
}

describe('GooglePlayService', () => {
  let service: GooglePlayService;

  beforeEach(async () => {
    jest.clearAllMocks();
    useFixedClock();
    mockGetClient.mockResolvedValue({ request: mockRequest });
    service = await make();
  });

  afterEach(useRealClock);

  describe('verifyPushToken', () => {
    const ticket = (payload: unknown) => ({ getPayload: () => payload });

    it('SUB-12: accepts a Google-signed push JWT from the configured service account', async () => {
      mockVerifyIdToken.mockResolvedValue(
        ticket({ email_verified: true, email: 'pubsub@x.iam.gserviceaccount.com' }),
      );
      await expect(service.verifyPushToken('Bearer jwt')).resolves.toBe(true);
      expect(mockVerifyIdToken).toHaveBeenCalledWith({ idToken: 'jwt', audience: CONFIG.pubsubAudience });
    });

    it.each([undefined, '', 'Basic abc', 'Bearer'])(
      'SUB-12: refuses a missing bearer token (%p)',
      async (header) => {
        await expect(service.verifyPushToken(header)).resolves.toBe(false);
        expect(mockVerifyIdToken).not.toHaveBeenCalled();
      },
    );

    it('SUB-12: refuses every push while the audience or email is not configured', async () => {
      const noAudience = await make({ ...CONFIG, pubsubAudience: '' });
      const noEmail = await make({ ...CONFIG, pubsubServiceAccountEmail: '' });
      await expect(noAudience.verifyPushToken('Bearer jwt')).resolves.toBe(false);
      await expect(noEmail.verifyPushToken('Bearer jwt')).resolves.toBe(false);
      expect(mockVerifyIdToken).not.toHaveBeenCalled();
    });

    it('SUB-12: refuses a token signed for another service account', async () => {
      mockVerifyIdToken.mockResolvedValue(
        ticket({ email_verified: true, email: 'other@x.iam.gserviceaccount.com' }),
      );
      await expect(service.verifyPushToken('Bearer jwt')).resolves.toBe(false);
    });

    it('SUB-12: refuses an unverified email', async () => {
      mockVerifyIdToken.mockResolvedValue(
        ticket({ email_verified: false, email: CONFIG.pubsubServiceAccountEmail }),
      );
      await expect(service.verifyPushToken('Bearer jwt')).resolves.toBe(false);
    });

    it('SUB-12: refuses a token Google does not verify (forged, expired, wrong audience)', async () => {
      mockVerifyIdToken.mockRejectedValue(new Error('Wrong recipient'));
      await expect(service.verifyPushToken('Bearer jwt')).resolves.toBe(false);
    });
  });

  describe('fetchState', () => {
    it('SUB-13: reads the subscription from purchases.subscriptionsv2 and maps an active purchase', async () => {
      mockRequest.mockResolvedValue({ data: purchase() });
      const state = await service.fetchState('tok/en');
      expect(mockRequest).toHaveBeenCalledWith({
        url: `${API}/purchases/subscriptionsv2/tokens/tok%2Fen`,
        method: 'GET',
        data: undefined,
      });
      expect(state).toMatchObject({
        productId: 'hf_gold_1m',
        originalTransactionId: 'tok/en',
        transactionId: 'GPA.1',
        environment: StoreEnvironment.PRODUCTION,
        accountToken: 'user-1',
        purchasedAt: new Date('2026-03-01T00:00:00.000Z'),
        expiresAt: new Date(LATER),
        autoRenew: true,
        status: StoreTransactionStatus.ACTIVE,
        graceExpiresAt: null,
        revokedAt: null,
        isTrial: false,
        offerType: null,
        linkedPurchaseToken: null,
        acknowledged: false,
        pending: false,
      });
    });

    it('falls back to the token and now when Play omits the order id, start time and account id', async () => {
      mockRequest.mockResolvedValue({
        data: purchase({
          latestOrderId: undefined,
          startTime: undefined,
          externalAccountIdentifiers: undefined,
        }),
      });
      const state = await service.fetchState('tok');
      expect(state.transactionId).toBe('tok');
      expect(state.purchasedAt).toEqual(TEST_NOW);
      expect(state.accountToken).toBeNull();
    });

    it('marks an acknowledged purchase, a test purchase as SANDBOX and carries the linked token', async () => {
      mockRequest.mockResolvedValue({
        data: purchase({
          acknowledgementState: 'ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED',
          testPurchase: {},
          linkedPurchaseToken: 'old',
        }),
      });
      const state = await service.fetchState('tok');
      expect(state.acknowledged).toBe(true);
      expect(state.environment).toBe(StoreEnvironment.SANDBOX);
      expect(state.linkedPurchaseToken).toBe('old');
    });

    it('turns auto-renew off when the plan says so', async () => {
      mockRequest.mockResolvedValue({
        data: purchase({}, { autoRenewingPlan: { autoRenewEnabled: false } }),
      });
      expect((await service.fetchState('tok')).autoRenew).toBe(false);
    });

    it('a cancelled subscription keeps access until the paid period ends, without auto-renew', async () => {
      mockRequest.mockResolvedValue({ data: purchase({ subscriptionState: 'SUBSCRIPTION_STATE_CANCELED' }) });
      expect(await service.fetchState('tok')).toMatchObject({
        status: StoreTransactionStatus.ACTIVE,
        autoRenew: false,
      });
    });

    it('a cancelled subscription past its expiry is EXPIRED', async () => {
      mockRequest.mockResolvedValue({
        data: purchase({ subscriptionState: 'SUBSCRIPTION_STATE_CANCELED' }, { expiryTime: EARLIER }),
      });
      expect((await service.fetchState('tok')).status).toBe(StoreTransactionStatus.EXPIRED);
    });

    it('an ACTIVE state whose expiry has passed is EXPIRED', async () => {
      mockRequest.mockResolvedValue({ data: purchase({}, { expiryTime: EARLIER }) });
      expect((await service.fetchState('tok')).status).toBe(StoreTransactionStatus.EXPIRED);
    });

    it('a grace period is GRACE with graceExpiresAt at the line expiry and auto-renew on', async () => {
      mockRequest.mockResolvedValue({
        data: purchase({ subscriptionState: 'SUBSCRIPTION_STATE_IN_GRACE_PERIOD' }),
      });
      expect(await service.fetchState('tok')).toMatchObject({
        status: StoreTransactionStatus.GRACE,
        graceExpiresAt: new Date(LATER),
        autoRenew: true,
      });
    });

    it.each(['SUBSCRIPTION_STATE_ON_HOLD', 'SUBSCRIPTION_STATE_PAUSED'])(
      '%s is ON_HOLD without access or auto-renew',
      async (raw) => {
        mockRequest.mockResolvedValue({ data: purchase({ subscriptionState: raw }) });
        expect(await service.fetchState('tok')).toMatchObject({
          status: StoreTransactionStatus.ON_HOLD,
          autoRenew: false,
        });
      },
    );

    it('a pending purchase is flagged pending', async () => {
      mockRequest.mockResolvedValue({ data: purchase({ subscriptionState: 'SUBSCRIPTION_STATE_PENDING' }) });
      expect(await service.fetchState('tok')).toMatchObject({
        pending: true,
        status: StoreTransactionStatus.EXPIRED,
      });
    });

    it.each(['SUBSCRIPTION_STATE_EXPIRED', 'SUBSCRIPTION_STATE_UNSPECIFIED', undefined])(
      'state %p is EXPIRED',
      async (raw) => {
        mockRequest.mockResolvedValue({ data: purchase({ subscriptionState: raw }) });
        expect((await service.fetchState('tok')).status).toBe(StoreTransactionStatus.EXPIRED);
      },
    );

    it('SUB-25: an offer tagged `trial` is a trial with an INTRODUCTORY offer', async () => {
      mockRequest.mockResolvedValue({ data: purchase({}, { offerDetails: { offerTags: ['trial'] } }) });
      expect(await service.fetchState('tok')).toMatchObject({
        isTrial: true,
        offerType: StoreOfferType.INTRODUCTORY,
      });
    });

    it('SUB-25: an offer tagged `promo` is an OFFER_CODE, not a trial', async () => {
      mockRequest.mockResolvedValue({ data: purchase({}, { offerDetails: { offerTags: ['promo'] } }) });
      expect(await service.fetchState('tok')).toMatchObject({
        isTrial: false,
        offerType: StoreOfferType.OFFER_CODE,
      });
    });

    it.each([
      ['no line items', { lineItems: [] }],
      ['no product id', { lineItems: [{ expiryTime: LATER }] }],
      ['no expiry', { lineItems: [{ productId: 'hf_gold_1m' }] }],
    ])('SUB-7: a purchase with %s is INVALID_PURCHASE', async (_label, overrides) => {
      mockRequest.mockResolvedValue({ data: purchase(overrides as Partial<PlaySubscriptionPurchaseV2>) });
      await expect(service.fetchState('tok')).rejects.toMatchObject({
        code: SubscriptionErrorCode.INVALID_PURCHASE,
      });
    });

    it.each([400, 404, 410])(
      'SUB-7: Play answering %i (token unknown) is INVALID_PURCHASE',
      async (status) => {
        mockRequest.mockRejectedValue(Object.assign(new Error('nope'), { response: { status } }));
        await expect(service.fetchState('tok')).rejects.toMatchObject({
          code: SubscriptionErrorCode.INVALID_PURCHASE,
        });
      },
    );

    it.each([401, 500, undefined])(
      'SUB-7: any other API failure (%p) is STORE_UNAVAILABLE',
      async (status) => {
        mockRequest.mockRejectedValue(
          Object.assign(new Error('down'), status ? { response: { status } } : {}),
        );
        await expect(service.fetchState('tok')).rejects.toMatchObject({
          code: SubscriptionErrorCode.STORE_UNAVAILABLE,
        });
      },
    );

    it('SUB-7: STORE_UNAVAILABLE without a package name or service account', async () => {
      for (const config of [
        { ...CONFIG, packageName: '' },
        { ...CONFIG, serviceAccount: '' },
      ]) {
        const unconfigured = await make(config);
        await expect(unconfigured.fetchState('tok')).rejects.toMatchObject({
          code: SubscriptionErrorCode.STORE_UNAVAILABLE,
        });
      }
      expect(mockRequest).not.toHaveBeenCalled();
    });

    it('SUB-7: STORE_UNAVAILABLE when the service account JSON is unusable', async () => {
      const broken = await make({ ...CONFIG, serviceAccount: '{not json' });
      await expect(broken.fetchState('tok')).rejects.toMatchObject({
        code: SubscriptionErrorCode.STORE_UNAVAILABLE,
      });
    });

    it('SUB-7: STORE_UNAVAILABLE when Google auth cannot make a client', async () => {
      mockGetClient.mockRejectedValue(new Error('no key'));
      await expect(service.fetchState('tok')).rejects.toMatchObject({
        code: SubscriptionErrorCode.STORE_UNAVAILABLE,
      });
    });
  });

  describe('fetchProduct and acknowledge', () => {
    it('SUB-42: reads a one-time product purchase', async () => {
      mockRequest.mockResolvedValue({ data: { purchaseState: 0 } });
      await expect(service.fetchProduct('hf_boosts_1', 'tok')).resolves.toEqual({ purchaseState: 0 });
      expect(mockRequest).toHaveBeenCalledWith({
        url: `${API}/purchases/products/hf_boosts_1/tokens/tok`,
        method: 'GET',
        data: undefined,
      });
    });

    it('SUB-7: acknowledges a subscription purchase with a POST', async () => {
      mockRequest.mockResolvedValue({ data: {} });
      await service.acknowledge('hf_gold_1m', 'tok');
      expect(mockRequest).toHaveBeenCalledWith({
        url: `${API}/purchases/subscriptions/hf_gold_1m/tokens/tok:acknowledge`,
        method: 'POST',
        data: {},
      });
    });

    it('exposes the configured package name', () => {
      expect(service.packageName).toBe('app.heartflint');
    });
  });
});
