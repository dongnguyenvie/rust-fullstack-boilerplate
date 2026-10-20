import {
  AppStoreServerAPIClient,
  Environment,
  SignedDataVerifier,
  Status,
  VerificationException,
  VerificationStatus,
} from '@apple/app-store-server-library';
import { ConfigService } from '@nestjs/config';
import { StoreEnvironment, StoreOfferType, StoreTransactionStatus, SubscriptionErrorCode } from '@repo/core';
import { TEST_NOW, createConfigFake, createTestingModule, useFixedClock, useRealClock } from '@test/index';
import { SubscriptionError } from '../subscriptions.errors';
import { AppStoreService } from './app-store.service';

type VerifierMock = {
  verifyAndDecodeTransaction: jest.Mock;
  verifyAndDecodeNotification: jest.Mock;
  verifyAndDecodeRenewalInfo: jest.Mock;
};

const mockVerifiers: Record<string, VerifierMock> = {};
const mockClient = { getAllSubscriptionStatuses: jest.fn() };

jest.mock('@apple/app-store-server-library', () => {
  const actual = jest.requireActual('@apple/app-store-server-library');
  return {
    ...actual,
    SignedDataVerifier: jest.fn(
      (_certs: unknown, _online: unknown, environment: string) => mockVerifiers[environment],
    ),
    AppStoreServerAPIClient: jest.fn(() => mockClient),
  };
});

const DAY_MS = 24 * 3600 * 1000;
const FULL_CONFIG = {
  bundleId: 'app.heartflint',
  issuerId: 'issuer',
  keyId: 'key',
  privateKey: 'pem',
  environment: 'Production' as const,
  appAppleId: 123,
  rootCertificates: ['cm9vdA=='],
};

function verifier(): VerifierMock {
  return {
    verifyAndDecodeTransaction: jest.fn(),
    verifyAndDecodeNotification: jest.fn(),
    verifyAndDecodeRenewalInfo: jest.fn(),
  };
}

const wrongEnvironment = () => new VerificationException(VerificationStatus.INVALID_ENVIRONMENT);
const badSignature = () => new VerificationException(VerificationStatus.VERIFICATION_FAILURE);

function transaction(o: Record<string, unknown> = {}) {
  return {
    originalTransactionId: 'orig-1',
    transactionId: 'tx-2',
    productId: 'hf_gold_1m',
    environment: Environment.PRODUCTION,
    appAccountToken: 'member-1',
    purchaseDate: TEST_NOW.getTime() - DAY_MS,
    expiresDate: TEST_NOW.getTime() + 29 * DAY_MS,
    ...o,
  };
}

async function serviceWith(config: Partial<typeof FULL_CONFIG> = {}) {
  const module = await createTestingModule(
    [AppStoreService],
    [{ token: ConfigService, useValue: createConfigFake({ appStore: { ...FULL_CONFIG, ...config } }) }],
  );
  return module.get(AppStoreService);
}

const code = (c: SubscriptionErrorCode) => expect.objectContaining({ code: c });

describe('AppStoreService (SUB-7, SUB-12, SUB-13)', () => {
  let production: VerifierMock;
  let sandbox: VerifierMock;

  beforeEach(() => {
    useFixedClock();
    jest.clearAllMocks();
    production = mockVerifiers[Environment.PRODUCTION] = verifier();
    sandbox = mockVerifiers[Environment.SANDBOX] = verifier();
  });

  afterEach(() => useRealClock());

  describe('verifyTransaction / verifyNotification (SUB-7, SUB-12)', () => {
    it('SUB-7: verifies with the production verifier for this bundle and app', async () => {
      const service = await serviceWith();
      production.verifyAndDecodeTransaction.mockResolvedValue(transaction());
      await expect(service.verifyTransaction('jws')).resolves.toEqual(transaction());
      expect(SignedDataVerifier).toHaveBeenCalledWith(
        [Buffer.from('cm9vdA==', 'base64')],
        true,
        Environment.PRODUCTION,
        'app.heartflint',
        123,
      );
      expect(sandbox.verifyAndDecodeTransaction).not.toHaveBeenCalled();
    });

    it('SUB-7: Production also accepts Sandbox signed data (App Review, TestFlight)', async () => {
      const service = await serviceWith();
      production.verifyAndDecodeTransaction.mockRejectedValue(wrongEnvironment());
      sandbox.verifyAndDecodeTransaction.mockResolvedValue(transaction({ environment: Environment.SANDBOX }));
      await expect(service.verifyTransaction('jws')).resolves.toMatchObject({
        environment: Environment.SANDBOX,
      });
    });

    it('SUB-7: a Sandbox server never accepts Production data', async () => {
      const service = await serviceWith({ environment: 'Sandbox' as never });
      sandbox.verifyAndDecodeTransaction.mockRejectedValue(wrongEnvironment());
      await expect(service.verifyTransaction('jws')).rejects.toEqual(
        code(SubscriptionErrorCode.INVALID_PURCHASE),
      );
      expect(production.verifyAndDecodeTransaction).not.toHaveBeenCalled();
    });

    it('SUB-7: INVALID_PURCHASE for a bad signature, without trying another environment', async () => {
      const service = await serviceWith();
      production.verifyAndDecodeTransaction.mockRejectedValue(badSignature());
      await expect(service.verifyTransaction('forged')).rejects.toEqual(
        code(SubscriptionErrorCode.INVALID_PURCHASE),
      );
      expect(sandbox.verifyAndDecodeTransaction).not.toHaveBeenCalled();
    });

    it('SUB-7: INVALID_PURCHASE for any other verification error', async () => {
      const service = await serviceWith();
      production.verifyAndDecodeTransaction.mockRejectedValue(new Error('malformed'));
      await expect(service.verifyTransaction('junk')).rejects.toBeInstanceOf(SubscriptionError);
    });

    it.each([
      ['no bundle id', { bundleId: '' }],
      ['no root certificates', { rootCertificates: [] }],
      ['no app Apple id in Production', { appAppleId: undefined }],
    ])('SUB-7: STORE_UNAVAILABLE when the verifier is not configured (%s)', async (_label, config) => {
      const service = await serviceWith(config as never);
      await expect(service.verifyTransaction('jws')).rejects.toEqual(
        code(SubscriptionErrorCode.STORE_UNAVAILABLE),
      );
    });

    it('SUB-7: builds each verifier once', async () => {
      const service = await serviceWith();
      production.verifyAndDecodeTransaction.mockResolvedValue(transaction());
      await service.verifyTransaction('a');
      await service.verifyTransaction('b');
      expect(SignedDataVerifier).toHaveBeenCalledTimes(1);
    });

    it('SUB-12: verifies a notification the same way; a forged one is INVALID_PURCHASE', async () => {
      const service = await serviceWith();
      production.verifyAndDecodeNotification.mockResolvedValueOnce({ notificationUUID: 'n-1' });
      await expect(service.verifyNotification('jws')).resolves.toEqual({ notificationUUID: 'n-1' });
      production.verifyAndDecodeNotification.mockRejectedValueOnce(badSignature());
      await expect(service.verifyNotification('forged')).rejects.toEqual(
        code(SubscriptionErrorCode.INVALID_PURCHASE),
      );
    });
  });

  describe('currentState from the App Store Server API (SUB-13)', () => {
    it('SUB-13: INVALID_PURCHASE without a transaction id', async () => {
      const service = await serviceWith();
      await expect(service.currentState({})).rejects.toEqual(code(SubscriptionErrorCode.INVALID_PURCHASE));
    });

    it('SUB-13: reads the latest transaction and renewal of this subscription', async () => {
      const service = await serviceWith();
      mockClient.getAllSubscriptionStatuses.mockResolvedValue({
        data: [
          {
            lastTransactions: [
              { originalTransactionId: 'other', signedTransactionInfo: 'x', status: Status.ACTIVE },
              {
                originalTransactionId: 'orig-1',
                signedTransactionInfo: 'latest',
                signedRenewalInfo: 'renewal',
                status: Status.ACTIVE,
              },
            ],
          },
        ],
      });
      production.verifyAndDecodeTransaction.mockResolvedValue(transaction());
      production.verifyAndDecodeRenewalInfo.mockResolvedValue({ autoRenewStatus: 0 });

      const state = await service.currentState(transaction({ transactionId: 'tx-1' }));

      expect(AppStoreServerAPIClient).toHaveBeenCalledWith(
        'pem',
        'key',
        'issuer',
        'app.heartflint',
        Environment.PRODUCTION,
      );
      expect(mockClient.getAllSubscriptionStatuses).toHaveBeenCalledWith('orig-1');
      expect(production.verifyAndDecodeTransaction).toHaveBeenCalledWith('latest');
      expect(state).toMatchObject({
        productId: 'hf_gold_1m',
        originalTransactionId: 'orig-1',
        transactionId: 'tx-2',
        environment: StoreEnvironment.PRODUCTION,
        accountToken: 'member-1',
        purchasedAt: new Date(TEST_NOW.getTime() - DAY_MS),
        expiresAt: new Date(TEST_NOW.getTime() + 29 * DAY_MS),
        autoRenew: false,
        status: StoreTransactionStatus.ACTIVE,
        graceExpiresAt: null,
        revokedAt: null,
        isTrial: false,
        offerType: null,
      });
    });

    it('SUB-13: a Sandbox subscription is read from the Sandbox API', async () => {
      const service = await serviceWith();
      mockClient.getAllSubscriptionStatuses.mockResolvedValue({ data: [] });
      await expect(
        service.currentState({ originalTransactionId: 'orig-1', environment: Environment.SANDBOX }),
      ).rejects.toEqual(code(SubscriptionErrorCode.INVALID_PURCHASE));
      expect(AppStoreServerAPIClient).toHaveBeenCalledWith(
        'pem',
        'key',
        'issuer',
        'app.heartflint',
        Environment.SANDBOX,
      );
    });

    it.each([
      [Status.ACTIVE, StoreTransactionStatus.ACTIVE],
      [Status.EXPIRED, StoreTransactionStatus.EXPIRED],
      [Status.BILLING_RETRY, StoreTransactionStatus.ON_HOLD],
      [Status.BILLING_GRACE_PERIOD, StoreTransactionStatus.GRACE],
      [Status.REVOKED, StoreTransactionStatus.REVOKED],
    ])('SUB-14: Apple status %s maps to %s', async (status, expected) => {
      const service = await serviceWith();
      mockClient.getAllSubscriptionStatuses.mockResolvedValue({
        data: [
          {
            lastTransactions: [{ originalTransactionId: 'orig-1', signedTransactionInfo: 'latest', status }],
          },
        ],
      });
      production.verifyAndDecodeTransaction.mockResolvedValue(transaction());
      await expect(service.currentState(transaction())).resolves.toMatchObject({ status: expected });
    });

    it('SUB-14: a grace period carries its end from the renewal info', async () => {
      const service = await serviceWith();
      const graceEnd = TEST_NOW.getTime() + 6 * DAY_MS;
      mockClient.getAllSubscriptionStatuses.mockResolvedValue({
        data: [
          {
            lastTransactions: [
              {
                originalTransactionId: 'orig-1',
                signedTransactionInfo: 't',
                signedRenewalInfo: 'r',
                status: Status.BILLING_GRACE_PERIOD,
              },
            ],
          },
        ],
      });
      production.verifyAndDecodeTransaction.mockResolvedValue(
        transaction({ expiresDate: TEST_NOW.getTime() - DAY_MS }),
      );
      production.verifyAndDecodeRenewalInfo.mockResolvedValue({
        autoRenewStatus: 1,
        gracePeriodExpiresDate: graceEnd,
      });
      await expect(service.currentState(transaction())).resolves.toMatchObject({
        status: StoreTransactionStatus.GRACE,
        graceExpiresAt: new Date(graceEnd),
        autoRenew: true,
      });
    });

    it('SUB-13: INVALID_PURCHASE when Apple does not know the subscription', async () => {
      const service = await serviceWith();
      mockClient.getAllSubscriptionStatuses.mockResolvedValue({
        data: [{ lastTransactions: [{ originalTransactionId: 'orig-1' }] }],
      });
      await expect(service.currentState(transaction())).rejects.toEqual(
        code(SubscriptionErrorCode.INVALID_PURCHASE),
      );
    });

    it('SUB-14: STORE_UNAVAILABLE when the API call fails', async () => {
      const service = await serviceWith();
      mockClient.getAllSubscriptionStatuses.mockRejectedValue(new Error('ECONNRESET'));
      await expect(service.currentState(transaction())).rejects.toEqual(
        code(SubscriptionErrorCode.STORE_UNAVAILABLE),
      );
    });

    it('SUB-13: a forged transaction in the API answer stays INVALID_PURCHASE', async () => {
      const service = await serviceWith();
      mockClient.getAllSubscriptionStatuses.mockResolvedValue({
        data: [
          {
            lastTransactions: [
              { originalTransactionId: 'orig-1', signedTransactionInfo: 'forged', status: Status.ACTIVE },
            ],
          },
        ],
      });
      production.verifyAndDecodeTransaction.mockRejectedValue(badSignature());
      await expect(service.currentState(transaction())).rejects.toEqual(
        code(SubscriptionErrorCode.INVALID_PURCHASE),
      );
    });

    it('SUB-13: an unreadable renewal info is ignored', async () => {
      const service = await serviceWith();
      mockClient.getAllSubscriptionStatuses.mockResolvedValue({
        data: [
          {
            lastTransactions: [
              {
                originalTransactionId: 'orig-1',
                signedTransactionInfo: 't',
                signedRenewalInfo: 'bad',
                status: Status.ACTIVE,
              },
            ],
          },
        ],
      });
      production.verifyAndDecodeTransaction.mockResolvedValue(transaction());
      production.verifyAndDecodeRenewalInfo.mockRejectedValue(badSignature());
      await expect(service.currentState(transaction())).resolves.toMatchObject({
        status: StoreTransactionStatus.ACTIVE,
        autoRenew: true,
      });
    });
  });

  describe('currentState from signed data only (no API credentials)', () => {
    let service: AppStoreService;

    beforeEach(async () => {
      service = await serviceWith({ privateKey: '' });
    });

    it('SUB-13: derives ACTIVE from a future expiry, without calling the API', async () => {
      await expect(service.currentState(transaction())).resolves.toMatchObject({
        status: StoreTransactionStatus.ACTIVE,
        autoRenew: true,
      });
      expect(AppStoreServerAPIClient).not.toHaveBeenCalled();
    });

    it('SUB-17: a revocation date means REVOKED as of that date', async () => {
      const revoked = TEST_NOW.getTime() - 3600_000;
      await expect(service.currentState(transaction({ revocationDate: revoked }))).resolves.toMatchObject({
        status: StoreTransactionStatus.REVOKED,
        revokedAt: new Date(revoked),
        autoRenew: false,
      });
    });

    it('SUB-14: past expiry inside the renewal grace period is GRACE', async () => {
      const graceEnd = TEST_NOW.getTime() + DAY_MS;
      production.verifyAndDecodeRenewalInfo.mockResolvedValue({
        autoRenewStatus: 1,
        gracePeriodExpiresDate: graceEnd,
      });
      await expect(
        service.currentState(transaction({ expiresDate: TEST_NOW.getTime() - 1 }), 'renewal'),
      ).resolves.toMatchObject({
        status: StoreTransactionStatus.GRACE,
        graceExpiresAt: new Date(graceEnd),
      });
    });

    it('SUB-15: past expiry with no grace is EXPIRED', async () => {
      await expect(
        service.currentState(transaction({ expiresDate: TEST_NOW.getTime() - 1 })),
      ).resolves.toMatchObject({
        status: StoreTransactionStatus.EXPIRED,
        graceExpiresAt: null,
        autoRenew: false,
      });
    });

    it('SUB-25: an introductory free trial is a trial', async () => {
      await expect(
        service.currentState(transaction({ offerType: 1, offerDiscountType: 'FREE_TRIAL' })),
      ).resolves.toMatchObject({
        isTrial: true,
        offerType: StoreOfferType.INTRODUCTORY,
      });
    });

    it.each([
      [2, StoreOfferType.PROMOTIONAL],
      [3, StoreOfferType.OFFER_CODE],
    ])('SUB-25: offer type %s is %s and not a trial', async (offerType, expected) => {
      await expect(
        service.currentState(transaction({ offerType, offerDiscountType: 'FREE_TRIAL' })),
      ).resolves.toMatchObject({
        isTrial: false,
        offerType: expected,
      });
    });

    it('SUB-13: falls back to the transaction id and the Production environment', async () => {
      const state = await service.currentState({
        transactionId: 'only',
        productId: 'hf_plus_1m',
        expiresDate: TEST_NOW.getTime() + DAY_MS,
      });
      expect(state).toMatchObject({
        originalTransactionId: 'only',
        transactionId: 'only',
        environment: StoreEnvironment.PRODUCTION,
        accountToken: null,
      });
    });
  });
});
