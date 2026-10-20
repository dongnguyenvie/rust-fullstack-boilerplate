import { NotificationTypeV2, Subtype } from '@apple/app-store-server-library';
import {
  EntitlementSource,
  EntitlementStatus,
  StoreEnvironment,
  StoreTransactionStatus,
  SubscriptionErrorCode,
  SubscriptionStore,
  SubscriptionTier,
} from '@repo/core';
import { Prisma, type StoreTransaction } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import { RedisService } from '@core/redis/redis.service';
import { EventEmitter2 } from '@nestjs/event-emitter';
import {
  TEST_NOW,
  buildSubscription,
  createEventsSpy,
  createPrismaMock,
  createRedisServiceFake,
  createTestingModule,
  useFixedClock,
  useRealClock,
  uuid,
  type PrismaMock,
} from '@test/index';
import { BalanceService } from './consumables/balance.service';
import { ConsumablesService } from './consumables/consumables.service';
import { SubscriptionEntitlementService } from './entitlements';
import { GooglePlayService } from './google-play/google-play.service';
import { AppStoreService, type StoreSubscriptionState } from './services/app-store.service';
import { EXPIRY_SWEEP_LOCK, MANAGEMENT_URLS } from './subscriptions.constants';
import { SubscriptionError } from './subscriptions.errors';
import { SUBSCRIPTION_EVENTS } from './subscriptions.events';
import { SubscriptionsService } from './subscriptions.service';

const DAY_MS = 24 * 3600 * 1000;

function buildState(o: Partial<StoreSubscriptionState> = {}): StoreSubscriptionState {
  return {
    productId: 'hf_gold_1m',
    originalTransactionId: 'orig-1',
    transactionId: 'tx-1',
    environment: StoreEnvironment.PRODUCTION,
    accountToken: null,
    purchasedAt: TEST_NOW,
    expiresAt: new Date(TEST_NOW.getTime() + 30 * DAY_MS),
    autoRenew: true,
    status: StoreTransactionStatus.ACTIVE,
    graceExpiresAt: null,
    revokedAt: null,
    isTrial: false,
    offerType: null,
    payload: {},
    ...o,
  };
}

function buildTransaction(o: Partial<StoreTransaction> = {}): StoreTransaction {
  return {
    id: uuid(),
    userId: uuid(),
    store: SubscriptionStore.APP_STORE,
    productId: 'hf_gold_1m',
    originalTransactionId: 'orig-1',
    transactionId: 'tx-1',
    environment: 'PRODUCTION',
    purchasedAt: TEST_NOW,
    expiresAt: new Date(TEST_NOW.getTime() + 30 * DAY_MS),
    autoRenew: true,
    status: StoreTransactionStatus.ACTIVE,
    revokedAt: null,
    isTrial: false,
    offerType: null,
    payload: {},
    createdAt: TEST_NOW,
    updatedAt: TEST_NOW,
    ...o,
  } as StoreTransaction;
}

const p2002 = () => new Prisma.PrismaClientKnownRequestError('dup', { code: 'P2002', clientVersion: 'x' });

describe('SubscriptionsService', () => {
  let service: SubscriptionsService;
  let prisma: PrismaMock;
  let redis: RedisService;
  let events: ReturnType<typeof createEventsSpy>;
  let appStore: { verifyTransaction: jest.Mock; verifyNotification: jest.Mock; currentState: jest.Mock };
  let play: { fetchState: jest.Mock };
  let entitlements: { planOf: jest.Mock; planFromDatabase: jest.Mock; invalidate: jest.Mock };
  let consumables: { onAppStoreNotification: jest.Mock };
  let balances: { purge: jest.Mock };
  const userId = uuid();

  beforeEach(async () => {
    useFixedClock();
    prisma = createPrismaMock();
    redis = createRedisServiceFake();
    // ioredis-mock instances share one keyspace; start each test empty.
    events = createEventsSpy();
    appStore = { verifyTransaction: jest.fn(), verifyNotification: jest.fn(), currentState: jest.fn() };
    play = { fetchState: jest.fn() };
    entitlements = {
      planOf: jest.fn().mockResolvedValue(SubscriptionTier.FREE),
      planFromDatabase: jest.fn().mockResolvedValue(SubscriptionTier.FREE),
      invalidate: jest.fn(),
    };
    consumables = { onAppStoreNotification: jest.fn() };
    balances = { purge: jest.fn() };
    const module = await createTestingModule(
      [SubscriptionsService],
      [
        { token: PrismaService, useValue: prisma },
        { token: RedisService, useValue: redis },
        { token: EventEmitter2, useValue: events },
        { token: AppStoreService, useValue: appStore },
        { token: GooglePlayService, useValue: play },
        { token: SubscriptionEntitlementService, useValue: entitlements },
        { token: ConsumablesService, useValue: consumables },
        { token: BalanceService, useValue: balances },
      ],
    );
    service = module.get(SubscriptionsService);
  });

  afterEach(() => useRealClock());

  /** Make `write` find no existing row and echo back what it creates. */
  function storeAcceptsWrites() {
    prisma.storeTransaction.findUnique.mockResolvedValue(null);
    prisma.storeTransaction.create.mockImplementation((async ({ data }: { data: object }) => ({
      id: 'row-1',
      ...data,
    })) as never);
    prisma.storeTransaction.update.mockImplementation((async ({
      where,
      data,
    }: {
      where: { id: string };
      data: object;
    }) => ({
      id: where.id,
      ...data,
    })) as never);
  }

  describe('products (SUB-5)', () => {
    it('SUB-5: lists every plan and period without prices', () => {
      const products = service.products();
      expect(products).toContainEqual({
        productId: 'hf_plus_1m',
        plan: SubscriptionTier.PLUS,
        periodMonths: 1,
      });
      expect(products).toContainEqual({
        productId: 'hf_platinum_12m',
        plan: SubscriptionTier.PLATINUM,
        periodMonths: 12,
      });
      expect(products).toHaveLength(9);
    });
  });

  describe('mySubscription (SUB-4, SUB-16, SUB-26, SUB-30)', () => {
    it('SUB-4: the free plan has no store details', async () => {
      await expect(service.mySubscription(userId)).resolves.toEqual({
        plan: SubscriptionTier.FREE,
        status: null,
        expiresAt: null,
        willRenew: false,
        store: null,
        managementUrl: null,
        isTrial: false,
        source: null,
      });
      expect(prisma.entitlement.findFirst).not.toHaveBeenCalled();
    });

    it('SUB-4: reads the latest running entitlement of the current plan', async () => {
      entitlements.planOf.mockResolvedValue(SubscriptionTier.GOLD);
      prisma.entitlement.findFirst.mockResolvedValue(null);
      await expect(service.mySubscription(userId)).resolves.toMatchObject({
        plan: SubscriptionTier.GOLD,
        status: null,
        store: null,
      });
      expect(prisma.entitlement.findFirst).toHaveBeenCalledWith({
        where: {
          userId,
          plan: SubscriptionTier.GOLD,
          status: { in: [EntitlementStatus.ACTIVE, EntitlementStatus.GRACE] },
          expiresAt: { gt: TEST_NOW },
        },
        orderBy: { expiresAt: 'desc' },
      });
    });

    it('SUB-30: a promo or referral grant has no store behind it', async () => {
      entitlements.planOf.mockResolvedValue(SubscriptionTier.PLUS);
      const row = buildSubscription({ userId, plan: 'PLUS', source: 'PROMO', transactionId: null });
      prisma.entitlement.findFirst.mockResolvedValue(row);
      await expect(service.mySubscription(userId)).resolves.toEqual({
        plan: SubscriptionTier.PLUS,
        status: EntitlementStatus.ACTIVE,
        expiresAt: row.expiresAt,
        willRenew: false,
        store: null,
        managementUrl: null,
        isTrial: false,
        source: EntitlementSource.PROMO,
      });
    });

    it('SUB-16, SUB-26: a store subscription carries renewal, trial and the store management link', async () => {
      entitlements.planOf.mockResolvedValue(SubscriptionTier.GOLD);
      const tx = buildTransaction({ store: SubscriptionStore.PLAY_STORE, autoRenew: true, isTrial: true });
      const row = buildSubscription({ userId, transactionId: tx.id });
      prisma.entitlement.findFirst.mockResolvedValue(row);
      prisma.storeTransaction.findUnique.mockResolvedValue(tx);
      await expect(service.mySubscription(userId)).resolves.toEqual({
        plan: SubscriptionTier.GOLD,
        status: EntitlementStatus.ACTIVE,
        expiresAt: row.expiresAt,
        willRenew: true,
        store: SubscriptionStore.PLAY_STORE,
        managementUrl: MANAGEMENT_URLS.PLAY_STORE,
        isTrial: true,
        source: EntitlementSource.STORE,
      });
    });

    it('SUB-16: a subscription in grace does not report that it will renew', async () => {
      entitlements.planOf.mockResolvedValue(SubscriptionTier.GOLD);
      const tx = buildTransaction({ autoRenew: true });
      prisma.entitlement.findFirst.mockResolvedValue(
        buildSubscription({ transactionId: tx.id, status: 'GRACE' }),
      );
      prisma.storeTransaction.findUnique.mockResolvedValue(tx);
      await expect(service.mySubscription(userId)).resolves.toMatchObject({
        status: EntitlementStatus.GRACE,
        willRenew: false,
        managementUrl: MANAGEMENT_URLS.APP_STORE,
      });
    });

    it('SUB-4: falls back to the bare plan when the store row is gone', async () => {
      entitlements.planOf.mockResolvedValue(SubscriptionTier.GOLD);
      prisma.entitlement.findFirst.mockResolvedValue(buildSubscription({ transactionId: uuid() }));
      prisma.storeTransaction.findUnique.mockResolvedValue(null);
      await expect(service.mySubscription(userId)).resolves.toMatchObject({
        plan: SubscriptionTier.GOLD,
        store: null,
      });
    });
  });

  describe('verifyAppStorePurchase (SUB-7, SUB-9)', () => {
    it('SUB-7: verifies, binds the purchase to the member and returns the new plan', async () => {
      appStore.verifyTransaction.mockResolvedValue({
        appAccountToken: userId.toUpperCase(),
        originalTransactionId: 'orig-1',
      });
      appStore.currentState.mockResolvedValue(buildState());
      storeAcceptsWrites();
      entitlements.planFromDatabase
        .mockResolvedValueOnce(SubscriptionTier.FREE)
        .mockResolvedValue(SubscriptionTier.GOLD);
      entitlements.planOf.mockResolvedValue(SubscriptionTier.FREE);

      await service.verifyAppStorePurchase(userId, 'signed');

      expect(appStore.verifyTransaction).toHaveBeenCalledWith('signed');
      expect(prisma.storeTransaction.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          userId,
          store: SubscriptionStore.APP_STORE,
          originalTransactionId: 'orig-1',
        }),
      });
      expect(entitlements.planOf).toHaveBeenCalledWith(userId);
    });

    it('SUB-9: INVALID_PURCHASE when the purchase has no account token', async () => {
      appStore.verifyTransaction.mockResolvedValue({ originalTransactionId: 'orig-1' });
      await expect(service.verifyAppStorePurchase(userId, 'signed')).rejects.toMatchObject({
        code: SubscriptionErrorCode.INVALID_PURCHASE,
      });
      expect(appStore.currentState).not.toHaveBeenCalled();
    });

    it('SUB-9: PURCHASE_BELONGS_TO_ANOTHER_ACCOUNT when the account token is another member', async () => {
      appStore.verifyTransaction.mockResolvedValue({ appAccountToken: uuid() });
      await expect(service.verifyAppStorePurchase(userId, 'signed')).rejects.toMatchObject({
        code: SubscriptionErrorCode.PURCHASE_BELONGS_TO_ANOTHER_ACCOUNT,
      });
    });

    it('SUB-7: passes store errors through (INVALID_PURCHASE from verification)', async () => {
      appStore.verifyTransaction.mockRejectedValue(
        new SubscriptionError(SubscriptionErrorCode.INVALID_PURCHASE),
      );
      await expect(service.verifyAppStorePurchase(userId, 'forged')).rejects.toMatchObject({
        code: SubscriptionErrorCode.INVALID_PURCHASE,
      });
    });
  });

  describe('restorePurchases (SUB-10)', () => {
    beforeEach(() => {
      appStore.currentState.mockResolvedValue(buildState());
      storeAcceptsWrites();
    });

    it('SUB-10: Play tokens are not handled here; returns the current plan', async () => {
      await service.restorePurchases(userId, SubscriptionStore.PLAY_STORE, ['a']);
      expect(appStore.verifyTransaction).not.toHaveBeenCalled();
      expect(entitlements.planOf).toHaveBeenCalledWith(userId);
    });

    it('SUB-10: skips a transaction of another member when another one restores', async () => {
      appStore.verifyTransaction
        .mockResolvedValueOnce({ appAccountToken: uuid() })
        .mockResolvedValueOnce({ appAccountToken: userId });
      await expect(
        service.restorePurchases(userId, SubscriptionStore.APP_STORE, ['theirs', 'mine']),
      ).resolves.toBeDefined();
      expect(appStore.currentState).toHaveBeenCalledTimes(1);
    });

    it('SUB-10: throws the first failure when nothing restored', async () => {
      appStore.verifyTransaction.mockResolvedValueOnce({ appAccountToken: uuid() }).mockResolvedValueOnce({});
      await expect(
        service.restorePurchases(userId, SubscriptionStore.APP_STORE, ['a', 'b']),
      ).rejects.toMatchObject({
        code: SubscriptionErrorCode.PURCHASE_BELONGS_TO_ANOTHER_ACCOUNT,
      });
    });

    it('SUB-10: STORE_UNAVAILABLE stops the restore at once', async () => {
      appStore.verifyTransaction.mockRejectedValueOnce(
        new SubscriptionError(SubscriptionErrorCode.STORE_UNAVAILABLE),
      );
      await expect(
        service.restorePurchases(userId, SubscriptionStore.APP_STORE, ['a', 'b']),
      ).rejects.toMatchObject({
        code: SubscriptionErrorCode.STORE_UNAVAILABLE,
      });
      expect(appStore.verifyTransaction).toHaveBeenCalledTimes(1);
    });

    it('SUB-10: an unexpected error is not swallowed', async () => {
      appStore.verifyTransaction.mockRejectedValueOnce(new Error('boom'));
      await expect(service.restorePurchases(userId, SubscriptionStore.APP_STORE, ['a'])).rejects.toThrow(
        'boom',
      );
    });

    it('SUB-10: looks at no more than 20 transactions', async () => {
      appStore.verifyTransaction.mockResolvedValue({ appAccountToken: userId });
      await service.restorePurchases(
        userId,
        SubscriptionStore.APP_STORE,
        Array.from({ length: 25 }, (_, i) => `t${i}`),
      );
      expect(appStore.verifyTransaction).toHaveBeenCalledTimes(20);
    });

    it('SUB-10: an empty list returns the current plan', async () => {
      await expect(service.restorePurchases(userId, SubscriptionStore.APP_STORE, [])).resolves.toMatchObject({
        plan: SubscriptionTier.FREE,
      });
    });
  });

  describe('handleAppStoreNotification (SUB-12, SUB-13, SUB-17)', () => {
    const notificationId = 'n-1';
    const record = { id: 'rec-1', processedAt: null };

    function notification(type: string, extra: object = {}) {
      return {
        notificationUUID: notificationId,
        notificationType: type,
        data: { signedTransactionInfo: 'stx' },
        ...extra,
      };
    }

    beforeEach(() => {
      prisma.storeNotification.findUnique.mockResolvedValue(null);
      prisma.storeNotification.create.mockResolvedValue(record as never);
    });

    it('SUB-12: INVALID_PURCHASE when the notification has no id or type', async () => {
      appStore.verifyNotification.mockResolvedValue({ notificationType: NotificationTypeV2.DID_RENEW });
      await expect(service.handleAppStoreNotification('p')).rejects.toMatchObject({
        code: SubscriptionErrorCode.INVALID_PURCHASE,
      });
      appStore.verifyNotification.mockResolvedValue({ notificationUUID: notificationId });
      await expect(service.handleAppStoreNotification('p')).rejects.toMatchObject({
        code: SubscriptionErrorCode.INVALID_PURCHASE,
      });
    });

    it('SUB-12: a forged payload is rejected by verification', async () => {
      appStore.verifyNotification.mockRejectedValue(
        new SubscriptionError(SubscriptionErrorCode.INVALID_PURCHASE),
      );
      await expect(service.handleAppStoreNotification('forged')).rejects.toMatchObject({
        code: SubscriptionErrorCode.INVALID_PURCHASE,
      });
    });

    it('SUB-12: a notification already processed is ignored', async () => {
      appStore.verifyNotification.mockResolvedValue(notification(NotificationTypeV2.DID_RENEW));
      prisma.storeNotification.findUnique.mockResolvedValue({ id: 'rec-1', processedAt: TEST_NOW } as never);
      await service.handleAppStoreNotification('p');
      expect(prisma.storeNotification.findUnique).toHaveBeenCalledWith({
        where: { store_notificationId: { store: SubscriptionStore.APP_STORE, notificationId } },
      });
      expect(prisma.storeNotification.create).not.toHaveBeenCalled();
      expect(appStore.verifyTransaction).not.toHaveBeenCalled();
    });

    it('SUB-12: a concurrent delivery that lost the insert stops quietly', async () => {
      appStore.verifyNotification.mockResolvedValue(notification(NotificationTypeV2.DID_RENEW));
      prisma.storeNotification.create.mockRejectedValue(p2002());
      await expect(service.handleAppStoreNotification('p')).resolves.toBeUndefined();
      expect(prisma.storeNotification.update).not.toHaveBeenCalled();
    });

    it('SUB-12: other insert errors propagate', async () => {
      appStore.verifyNotification.mockResolvedValue(notification(NotificationTypeV2.DID_RENEW));
      prisma.storeNotification.create.mockRejectedValue(new Error('db down'));
      await expect(service.handleAppStoreNotification('p')).rejects.toThrow('db down');
    });

    it('SUB-12: an unhandled type is stored and acknowledged without a state change', async () => {
      appStore.verifyNotification.mockResolvedValue(notification(NotificationTypeV2.TEST));
      await service.handleAppStoreNotification('p');
      expect(prisma.storeNotification.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          store: SubscriptionStore.APP_STORE,
          notificationId,
          type: NotificationTypeV2.TEST,
          subtype: null,
        }),
      });
      expect(appStore.verifyTransaction).not.toHaveBeenCalled();
      expect(prisma.storeNotification.update).toHaveBeenCalledWith({
        where: { id: 'rec-1' },
        data: { processedAt: TEST_NOW },
      });
    });

    it('SUB-12: resumes a stored notification that was never processed', async () => {
      appStore.verifyNotification.mockResolvedValue(notification(NotificationTypeV2.TEST));
      prisma.storeNotification.findUnique.mockResolvedValue({ id: 'rec-old', processedAt: null } as never);
      await service.handleAppStoreNotification('p');
      expect(prisma.storeNotification.create).not.toHaveBeenCalled();
      expect(prisma.storeNotification.update).toHaveBeenCalledWith({
        where: { id: 'rec-old' },
        data: { processedAt: TEST_NOW },
      });
    });

    it('SUB-13: a renewal re-reads the state and updates the known member', async () => {
      appStore.verifyNotification.mockResolvedValue(
        notification(NotificationTypeV2.DID_RENEW, {
          data: { signedTransactionInfo: 'stx', signedRenewalInfo: 'sri' },
        }),
      );
      appStore.verifyTransaction.mockResolvedValue({
        originalTransactionId: 'orig-1',
        productId: 'hf_gold_1m',
      });
      const existing = buildTransaction({ userId });
      prisma.storeTransaction.findUnique.mockResolvedValue(existing);
      appStore.currentState.mockResolvedValue(buildState());
      prisma.storeTransaction.update.mockResolvedValue(existing);

      await service.handleAppStoreNotification('p');

      expect(appStore.currentState).toHaveBeenCalledWith(
        { originalTransactionId: 'orig-1', productId: 'hf_gold_1m' },
        'sri',
      );
      expect(prisma.entitlement.upsert).toHaveBeenCalledWith(
        expect.objectContaining({ update: expect.objectContaining({ status: EntitlementStatus.ACTIVE }) }),
      );
      expect(prisma.storeNotification.update).toHaveBeenCalled();
    });

    it('SUB-13: a first notification finds the member from the account token', async () => {
      appStore.verifyNotification.mockResolvedValue(notification(NotificationTypeV2.SUBSCRIBED));
      appStore.verifyTransaction.mockResolvedValue({
        transactionId: 'orig-1',
        productId: 'hf_gold_1m',
        appAccountToken: userId.toUpperCase(),
      });
      appStore.currentState.mockResolvedValue(buildState());
      storeAcceptsWrites();
      prisma.user.findUnique.mockResolvedValue({ id: userId } as never);

      await service.handleAppStoreNotification('p');

      expect(prisma.user.findUnique).toHaveBeenCalledWith({ where: { id: userId }, select: { id: true } });
      expect(prisma.storeTransaction.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ userId }),
      });
    });

    it('SUB-13: no member for the purchase: acknowledged, nothing applied', async () => {
      appStore.verifyNotification.mockResolvedValue(notification(NotificationTypeV2.SUBSCRIBED));
      appStore.verifyTransaction.mockResolvedValue({
        originalTransactionId: 'orig-1',
        productId: 'hf_gold_1m',
        appAccountToken: 'not-a-uuid',
      });
      prisma.storeTransaction.findUnique.mockResolvedValue(null);
      await service.handleAppStoreNotification('p');
      expect(prisma.user.findUnique).not.toHaveBeenCalled();
      expect(appStore.currentState).not.toHaveBeenCalled();
      expect(prisma.storeNotification.update).toHaveBeenCalled();
    });

    it('SUB-13: a handled notification without transaction info changes nothing', async () => {
      appStore.verifyNotification.mockResolvedValue(notification(NotificationTypeV2.EXPIRED, { data: {} }));
      await service.handleAppStoreNotification('p');
      expect(appStore.verifyTransaction).not.toHaveBeenCalled();
      expect(prisma.storeNotification.update).toHaveBeenCalled();
    });

    it('SUB-46: a consumable refund goes to the consumables service', async () => {
      const decoded = { originalTransactionId: 'c-1', productId: 'hf_super_likes_5' };
      appStore.verifyNotification.mockResolvedValue(notification(NotificationTypeV2.REFUND));
      appStore.verifyTransaction.mockResolvedValue(decoded);
      await service.handleAppStoreNotification('p');
      expect(consumables.onAppStoreNotification).toHaveBeenCalledWith(NotificationTypeV2.REFUND, decoded);
      expect(prisma.storeTransaction.findUnique).not.toHaveBeenCalled();
    });

    it.each([NotificationTypeV2.REFUND, NotificationTypeV2.REVOKE])(
      'SUB-17: %s removes access as of the notification',
      async (type) => {
        appStore.verifyNotification.mockResolvedValue(notification(type));
        appStore.verifyTransaction.mockResolvedValue({
          originalTransactionId: 'orig-1',
          productId: 'hf_gold_1m',
        });
        const existing = buildTransaction({ userId });
        prisma.storeTransaction.findUnique.mockResolvedValue(existing);
        prisma.storeTransaction.update.mockResolvedValue(existing);
        appStore.currentState.mockResolvedValue(buildState());

        await service.handleAppStoreNotification('p');

        expect(prisma.storeTransaction.update).toHaveBeenCalledWith(
          expect.objectContaining({
            data: expect.objectContaining({ status: StoreTransactionStatus.REVOKED, revokedAt: TEST_NOW }),
          }),
        );
        expect(prisma.entitlement.upsert).toHaveBeenCalledWith(
          expect.objectContaining({
            update: { plan: SubscriptionTier.GOLD, expiresAt: TEST_NOW, status: EntitlementStatus.REVOKED },
          }),
        );
      },
    );

    it('SUB-12: a failed renewal without grace puts a lapsed subscription on hold', async () => {
      appStore.verifyNotification.mockResolvedValue(notification(NotificationTypeV2.DID_FAIL_TO_RENEW));
      appStore.verifyTransaction.mockResolvedValue({
        originalTransactionId: 'orig-1',
        productId: 'hf_gold_1m',
      });
      const existing = buildTransaction({ userId });
      prisma.storeTransaction.findUnique.mockResolvedValue(existing);
      prisma.storeTransaction.update.mockResolvedValue(existing);
      appStore.currentState.mockResolvedValue(buildState({ expiresAt: new Date(TEST_NOW.getTime() - 1000) }));

      await service.handleAppStoreNotification('p');

      expect(prisma.entitlement.upsert).toHaveBeenCalledWith(
        expect.objectContaining({ update: expect.objectContaining({ status: EntitlementStatus.EXPIRED }) }),
      );
    });

    it('SUB-12: a failed renewal in the grace period keeps the store state', async () => {
      appStore.verifyNotification.mockResolvedValue(
        notification(NotificationTypeV2.DID_FAIL_TO_RENEW, { subtype: Subtype.GRACE_PERIOD }),
      );
      appStore.verifyTransaction.mockResolvedValue({
        originalTransactionId: 'orig-1',
        productId: 'hf_gold_1m',
      });
      const existing = buildTransaction({ userId });
      prisma.storeTransaction.findUnique.mockResolvedValue(existing);
      prisma.storeTransaction.update.mockResolvedValue(existing);
      const graceEnd = new Date(TEST_NOW.getTime() + 6 * DAY_MS);
      appStore.currentState.mockResolvedValue(
        buildState({
          expiresAt: new Date(TEST_NOW.getTime() - 1000),
          status: StoreTransactionStatus.GRACE,
          graceExpiresAt: graceEnd,
        }),
      );

      await service.handleAppStoreNotification('p');

      expect(prisma.entitlement.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          update: { plan: SubscriptionTier.GOLD, expiresAt: graceEnd, status: EntitlementStatus.GRACE },
        }),
      );
    });
  });

  describe('apply (SUB-7, SUB-8, SUB-15)', () => {
    it('SUB-7: UNKNOWN_PRODUCT for a product outside the catalog', async () => {
      await expect(
        service.apply(userId, SubscriptionStore.APP_STORE, buildState({ productId: 'hf_unknown' })),
      ).rejects.toMatchObject({
        code: SubscriptionErrorCode.UNKNOWN_PRODUCT,
      });
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('SUB-8: creates the store row and the entitlement for the product tier', async () => {
      storeAcceptsWrites();
      const state = buildState({ productId: 'hf_platinum_6m' });
      await service.apply(userId, SubscriptionStore.APP_STORE, state);
      expect(prisma.entitlement.upsert).toHaveBeenCalledWith({
        where: { transactionId: 'row-1' },
        create: {
          userId,
          plan: SubscriptionTier.PLATINUM,
          transactionId: 'row-1',
          startsAt: state.purchasedAt,
          expiresAt: state.expiresAt,
          status: EntitlementStatus.ACTIVE,
        },
        update: {
          plan: SubscriptionTier.PLATINUM,
          expiresAt: state.expiresAt,
          status: EntitlementStatus.ACTIVE,
        },
      });
    });

    it('SUB-8: PURCHASE_BELONGS_TO_ANOTHER_ACCOUNT when the store row is bound to another member', async () => {
      prisma.storeTransaction.findUnique.mockResolvedValue(buildTransaction({ userId: uuid() }));
      await expect(service.apply(userId, SubscriptionStore.APP_STORE, buildState())).rejects.toMatchObject({
        code: SubscriptionErrorCode.PURCHASE_BELONGS_TO_ANOTHER_ACCOUNT,
      });
      expect(prisma.entitlement.upsert).not.toHaveBeenCalled();
    });

    it('SUB-8: a concurrent insert (P2002) retries once as an update', async () => {
      const existing = buildTransaction({ id: 'row-2', userId });
      prisma.storeTransaction.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce(existing);
      prisma.storeTransaction.create.mockRejectedValueOnce(p2002());
      prisma.storeTransaction.update.mockResolvedValue(existing);
      await service.apply(userId, SubscriptionStore.APP_STORE, buildState());
      expect(prisma.storeTransaction.update).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 'row-2' } }),
      );
      expect(prisma.entitlement.upsert).toHaveBeenCalledWith(
        expect.objectContaining({ where: { transactionId: 'row-2' } }),
      );
    });

    it('SUB-8: any other write error propagates without a retry', async () => {
      prisma.storeTransaction.findUnique.mockResolvedValue(null);
      prisma.storeTransaction.create.mockRejectedValue(new Error('db down'));
      await expect(service.apply(userId, SubscriptionStore.APP_STORE, buildState())).rejects.toThrow(
        'db down',
      );
      expect(prisma.storeTransaction.create).toHaveBeenCalledTimes(1);
    });

    it('SUB-15: ON_HOLD ends access (entitlement EXPIRED)', async () => {
      storeAcceptsWrites();
      await service.apply(
        userId,
        SubscriptionStore.APP_STORE,
        buildState({ status: StoreTransactionStatus.ON_HOLD }),
      );
      expect(prisma.entitlement.upsert).toHaveBeenCalledWith(
        expect.objectContaining({ update: expect.objectContaining({ status: EntitlementStatus.EXPIRED }) }),
      );
    });

    it('SUB-15: GRACE without a grace end keeps the paid end', async () => {
      storeAcceptsWrites();
      const state = buildState({ status: StoreTransactionStatus.GRACE });
      await service.apply(userId, SubscriptionStore.APP_STORE, state);
      expect(prisma.entitlement.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          update: {
            plan: SubscriptionTier.GOLD,
            expiresAt: state.expiresAt,
            status: EntitlementStatus.GRACE,
          },
        }),
      );
    });

    it('SUB-17: REVOKED ends the entitlement at the revocation time', async () => {
      storeAcceptsWrites();
      const revokedAt = new Date(TEST_NOW.getTime() - DAY_MS);
      await service.apply(
        userId,
        SubscriptionStore.APP_STORE,
        buildState({ status: StoreTransactionStatus.REVOKED, revokedAt }),
      );
      expect(prisma.entitlement.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          update: { plan: SubscriptionTier.GOLD, expiresAt: revokedAt, status: EntitlementStatus.REVOKED },
        }),
      );
    });
  });

  describe('afterChange (SUB-15)', () => {
    it('SUB-15: FREE to paid drops the cache and announces started with the new plan', async () => {
      entitlements.planFromDatabase.mockResolvedValue(SubscriptionTier.GOLD);
      await service.afterChange(userId, SubscriptionTier.FREE, 'hf_gold_1m', SubscriptionStore.APP_STORE);
      expect(entitlements.invalidate).toHaveBeenCalledWith(userId);
      expect(events.named(SUBSCRIPTION_EVENTS.started)).toEqual([
        {
          event: SUBSCRIPTION_EVENTS.started,
          payload: {
            userId,
            plan: SubscriptionTier.GOLD,
            productId: 'hf_gold_1m',
            store: SubscriptionStore.APP_STORE,
          },
        },
      ]);
    });

    it('SUB-15: paid to FREE announces ended with the plan that ended', async () => {
      entitlements.planFromDatabase.mockResolvedValue(SubscriptionTier.FREE);
      await service.afterChange(userId, SubscriptionTier.PLUS, null, null);
      expect(events.named(SUBSCRIPTION_EVENTS.ended)).toEqual([
        {
          event: SUBSCRIPTION_EVENTS.ended,
          payload: { userId, plan: SubscriptionTier.PLUS, productId: null, store: null },
        },
      ]);
    });

    it('SUB-15: a change between paid plans announces nothing', async () => {
      entitlements.planFromDatabase.mockResolvedValue(SubscriptionTier.PLATINUM);
      await service.afterChange(userId, SubscriptionTier.GOLD, null, null);
      expect(events.emitted).toEqual([]);
    });
  });

  describe('sweepExpired (SUB-15, SUB-30)', () => {
    it('SUB-15: does nothing while another instance holds the sweep lock', async () => {
      await redis.acquireLock(EXPIRY_SWEEP_LOCK.key, EXPIRY_SWEEP_LOCK.ttlS, 'other');
      await expect(service.sweepExpired()).resolves.toBe(0);
      expect(prisma.entitlement.findMany).not.toHaveBeenCalled();
    });

    it('SUB-30: a promo grant past its end simply expires', async () => {
      const grant = buildSubscription({ userId, source: 'PROMO', transactionId: null, expiresAt: TEST_NOW });
      prisma.entitlement.findMany.mockResolvedValue([grant]);
      entitlements.planFromDatabase
        .mockResolvedValueOnce(SubscriptionTier.GOLD)
        .mockResolvedValue(SubscriptionTier.FREE);

      await expect(service.sweepExpired()).resolves.toBe(1);

      expect(prisma.entitlement.findMany).toHaveBeenCalledWith({
        where: {
          status: { in: [EntitlementStatus.ACTIVE, EntitlementStatus.GRACE] },
          expiresAt: { lte: TEST_NOW },
        },
        take: 500,
      });
      expect(prisma.entitlement.updateMany).toHaveBeenCalledWith({
        where: { id: grant.id, status: EntitlementStatus.ACTIVE, expiresAt: { lte: TEST_NOW } },
        data: { status: EntitlementStatus.EXPIRED },
      });
      expect(events.named(SUBSCRIPTION_EVENTS.ended)).toHaveLength(1);
    });

    it('SUB-15: releases the lock after the sweep', async () => {
      prisma.entitlement.findMany.mockResolvedValue([]);
      await service.sweepExpired();
      await expect(
        redis.acquireLock(EXPIRY_SWEEP_LOCK.key, EXPIRY_SWEEP_LOCK.ttlS, 'next'),
      ).resolves.toBeTruthy();
    });

    it('SUB-15: an App Store row past due is refreshed from the App Store first (late renewal self-heals)', async () => {
      const tx = buildTransaction({ userId, environment: 'SANDBOX' });
      prisma.entitlement.findMany.mockResolvedValue([
        buildSubscription({ userId, transactionId: tx.id, expiresAt: TEST_NOW }),
      ]);
      prisma.storeTransaction.findUnique.mockResolvedValue(tx);
      prisma.storeTransaction.update.mockResolvedValue(tx);
      appStore.currentState.mockResolvedValue(
        buildState({ expiresAt: new Date(TEST_NOW.getTime() + 30 * DAY_MS) }),
      );

      await service.sweepExpired();

      expect(appStore.currentState).toHaveBeenCalledWith({
        originalTransactionId: 'orig-1',
        environment: 'Sandbox',
      });
      expect(prisma.entitlement.upsert).toHaveBeenCalledWith(
        expect.objectContaining({ update: expect.objectContaining({ status: EntitlementStatus.ACTIVE }) }),
      );
      expect(prisma.entitlement.updateMany).not.toHaveBeenCalled();
    });

    it('SUB-15: re-reads a past-due Play subscription from Play, not the App Store', async () => {
      const tx = buildTransaction({
        userId,
        store: SubscriptionStore.PLAY_STORE,
        originalTransactionId: 'play-token',
      });
      prisma.entitlement.findMany.mockResolvedValue([
        buildSubscription({ userId, transactionId: tx.id, expiresAt: TEST_NOW }),
      ]);
      prisma.storeTransaction.findUnique.mockResolvedValue(tx);
      prisma.storeTransaction.update.mockResolvedValue(tx);
      play.fetchState.mockResolvedValue({
        ...buildState({ originalTransactionId: 'play-token' }),
        pending: false,
        acknowledged: true,
        linkedPurchaseToken: null,
      });

      await service.sweepExpired();

      expect(play.fetchState).toHaveBeenCalledWith('play-token');
      expect(appStore.currentState).not.toHaveBeenCalled();
      expect(prisma.entitlement.upsert).toHaveBeenCalledWith(
        expect.objectContaining({ update: expect.objectContaining({ status: EntitlementStatus.ACTIVE }) }),
      );
      expect(prisma.entitlement.updateMany).not.toHaveBeenCalled();
    });

    it('SUB-15: a pending Play purchase is left as it is', async () => {
      const tx = buildTransaction({ userId, store: SubscriptionStore.PLAY_STORE });
      prisma.entitlement.findMany.mockResolvedValue([
        buildSubscription({ userId, transactionId: tx.id, expiresAt: TEST_NOW }),
      ]);
      prisma.storeTransaction.findUnique.mockResolvedValue(tx);
      play.fetchState.mockResolvedValue({ ...buildState(), pending: true });
      await service.sweepExpired();
      expect(prisma.entitlement.upsert).not.toHaveBeenCalled();
      expect(prisma.entitlement.updateMany).not.toHaveBeenCalled();
    });

    it('SUB-15: when the store cannot be reached the past-due rows are expired', async () => {
      const tx = buildTransaction({ userId });
      prisma.entitlement.findMany.mockResolvedValue([
        buildSubscription({ userId, transactionId: tx.id, expiresAt: TEST_NOW }),
      ]);
      prisma.storeTransaction.findUnique.mockResolvedValue(tx);
      appStore.currentState.mockRejectedValue(new SubscriptionError(SubscriptionErrorCode.STORE_UNAVAILABLE));
      entitlements.planFromDatabase
        .mockResolvedValueOnce(SubscriptionTier.GOLD)
        .mockResolvedValue(SubscriptionTier.FREE);

      await service.sweepExpired();

      expect(prisma.storeTransaction.update).toHaveBeenCalledWith({
        where: { id: tx.id },
        data: { status: StoreTransactionStatus.EXPIRED },
      });
      expect(prisma.entitlement.updateMany).toHaveBeenCalledWith({
        where: {
          transactionId: tx.id,
          status: { in: [EntitlementStatus.ACTIVE, EntitlementStatus.GRACE] },
          expiresAt: { lte: TEST_NOW },
        },
        data: { status: EntitlementStatus.EXPIRED },
      });
      expect(events.named(SUBSCRIPTION_EVENTS.ended)).toEqual([
        {
          event: SUBSCRIPTION_EVENTS.ended,
          payload: {
            userId,
            plan: SubscriptionTier.GOLD,
            productId: 'hf_gold_1m',
            store: SubscriptionStore.APP_STORE,
          },
        },
      ]);
    });

    it('SUB-15: a missing store row is skipped', async () => {
      prisma.entitlement.findMany.mockResolvedValue([
        buildSubscription({ transactionId: uuid(), expiresAt: TEST_NOW }),
      ]);
      prisma.storeTransaction.findUnique.mockResolvedValue(null);
      await expect(service.sweepExpired()).resolves.toBe(1);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('SUB-15: one failing row does not stop the sweep', async () => {
      const a = buildSubscription({ transactionId: null, expiresAt: TEST_NOW });
      const b = buildSubscription({ transactionId: null, expiresAt: TEST_NOW });
      prisma.entitlement.findMany.mockResolvedValue([a, b]);
      prisma.entitlement.updateMany.mockRejectedValueOnce(new Error('db')).mockResolvedValue({ count: 1 });
      await expect(service.sweepExpired()).resolves.toBe(2);
      expect(prisma.entitlement.updateMany).toHaveBeenCalledTimes(2);
    });
  });

  describe('onUserPurged (ACC-61)', () => {
    it('ACC-61: removes entitlements, store links and balances, then drops the cache', async () => {
      await service.onUserPurged({ userId } as never);
      expect(prisma.entitlement.deleteMany).toHaveBeenCalledWith({ where: { userId } });
      expect(prisma.storeTransaction.deleteMany).toHaveBeenCalledWith({ where: { userId } });
      expect(balances.purge).toHaveBeenCalledWith(userId);
      expect(entitlements.invalidate).toHaveBeenCalledWith(userId);
    });

    it('ACC-61: a failure is logged, not thrown', async () => {
      prisma.$transaction.mockRejectedValueOnce(new Error('db'));
      await expect(service.onUserPurged({ userId } as never)).resolves.toBeUndefined();
      expect(balances.purge).not.toHaveBeenCalled();
    });
  });
});
