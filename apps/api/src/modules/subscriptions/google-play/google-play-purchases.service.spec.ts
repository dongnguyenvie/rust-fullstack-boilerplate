import {
  EntitlementStatus,
  StoreEnvironment,
  StoreTransactionStatus,
  SubscriptionErrorCode,
  SubscriptionStore,
} from '@repo/core';
import { Prisma, type StoreTransaction } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import {
  createPrismaMock,
  createTestingModule,
  TEST_NOW,
  useFixedClock,
  useRealClock,
  uuid,
  type PrismaMock,
} from '@test/index';
import { ConsumablesService } from '../consumables/consumables.service';
import { SubscriptionEntitlementService } from '../entitlements';
import { SubscriptionError } from '../subscriptions.errors';
import { SubscriptionsService } from '../subscriptions.service';
import { GooglePlayPurchasesService } from './google-play-purchases.service';
import { GooglePlayService } from './google-play.service';
import type { DeveloperNotification, PlayState } from './google-play.types';

const USER = '0b8a3c4e-1f2d-4c5b-9a6e-7d8f9a0b1c2d';
const STORE = SubscriptionStore.PLAY_STORE;
const PACKAGE = 'app.heartflint';
const MY_SUB = { tier: 'GOLD' };

function playState(overrides: Partial<PlayState> = {}): PlayState {
  return {
    productId: 'hf_gold_1m',
    originalTransactionId: 'tok',
    transactionId: 'GPA.1',
    environment: StoreEnvironment.PRODUCTION,
    accountToken: USER,
    purchasedAt: new Date('2026-03-01T00:00:00.000Z'),
    expiresAt: new Date('2026-04-01T00:00:00.000Z'),
    autoRenew: true,
    status: StoreTransactionStatus.ACTIVE,
    graceExpiresAt: null,
    revokedAt: null,
    isTrial: false,
    offerType: null,
    payload: {},
    linkedPurchaseToken: null,
    acknowledged: true,
    pending: false,
    ...overrides,
  };
}

function storedTransaction(overrides: Partial<StoreTransaction> = {}): StoreTransaction {
  return {
    id: uuid(),
    userId: USER,
    store: STORE,
    productId: 'hf_gold_1m',
    originalTransactionId: 'tok',
    transactionId: 'GPA.1',
    environment: StoreEnvironment.PRODUCTION,
    purchasedAt: new Date('2026-03-01T00:00:00.000Z'),
    expiresAt: new Date('2026-04-01T00:00:00.000Z'),
    autoRenew: true,
    status: StoreTransactionStatus.ACTIVE,
    revokedAt: null,
    isTrial: false,
    offerType: null,
    payload: { purchase: {} },
    ...overrides,
  } as StoreTransaction;
}

const playError = (code: SubscriptionErrorCode) => new SubscriptionError(code);
const p2002 = () => new Prisma.PrismaClientKnownRequestError('dup', { code: 'P2002', clientVersion: 'x' });

function push(event: DeveloperNotification, messageId = 'm-1') {
  return { message: { messageId, data: Buffer.from(JSON.stringify(event)).toString('base64') } };
}

describe('GooglePlayPurchasesService', () => {
  let service: GooglePlayPurchasesService;
  let prisma: PrismaMock;
  let play: { fetchState: jest.Mock; acknowledge: jest.Mock; packageName: string };
  let subscriptions: { apply: jest.Mock; mySubscription: jest.Mock };
  let entitlements: { invalidate: jest.Mock };
  let consumables: { onPlayVoided: jest.Mock };

  beforeEach(async () => {
    useFixedClock();
    prisma = createPrismaMock();
    play = {
      fetchState: jest.fn().mockResolvedValue(playState()),
      acknowledge: jest.fn(),
      packageName: PACKAGE,
    };
    subscriptions = { apply: jest.fn(), mySubscription: jest.fn().mockResolvedValue(MY_SUB) };
    entitlements = { invalidate: jest.fn() };
    consumables = { onPlayVoided: jest.fn() };
    const module = await createTestingModule(
      [GooglePlayPurchasesService],
      [
        { token: PrismaService, useValue: prisma },
        { token: GooglePlayService, useValue: play },
        { token: SubscriptionsService, useValue: subscriptions },
        { token: SubscriptionEntitlementService, useValue: entitlements },
        { token: ConsumablesService, useValue: consumables },
      ],
    );
    service = module.get(GooglePlayPurchasesService);
  });

  afterEach(useRealClock);

  describe('verifyPlayPurchase', () => {
    it('SUB-7: verifies the token, writes the state and answers the subscription', async () => {
      await expect(service.verifyPlayPurchase(USER, 'hf_gold_1m', 'tok')).resolves.toBe(MY_SUB);
      expect(play.fetchState).toHaveBeenCalledWith('tok');
      expect(subscriptions.apply).toHaveBeenCalledWith(USER, STORE, playState());
      expect(play.acknowledge).not.toHaveBeenCalled();
    });

    it('SUB-9: matches the account id case-insensitively', async () => {
      play.fetchState.mockResolvedValue(playState({ accountToken: USER.toUpperCase() }));
      await expect(service.verifyPlayPurchase(USER, 'hf_gold_1m', 'tok')).resolves.toBe(MY_SUB);
    });

    it('SUB-7: acknowledges a granting purchase that Play has not seen acknowledged, after writing it', async () => {
      play.fetchState.mockResolvedValue(playState({ acknowledged: false }));
      await service.verifyPlayPurchase(USER, 'hf_gold_1m', 'tok');
      expect(play.acknowledge).toHaveBeenCalledWith('hf_gold_1m', 'tok');
      expect(subscriptions.apply.mock.invocationCallOrder[0]!).toBeLessThan(
        play.acknowledge.mock.invocationCallOrder[0]!,
      );
    });

    it('SUB-7: acknowledges a purchase in GRACE too', async () => {
      play.fetchState.mockResolvedValue(
        playState({ acknowledged: false, status: StoreTransactionStatus.GRACE }),
      );
      await service.verifyPlayPurchase(USER, 'hf_gold_1m', 'tok');
      expect(play.acknowledge).toHaveBeenCalled();
    });

    it('SUB-7: does not acknowledge a purchase that grants nothing', async () => {
      play.fetchState.mockResolvedValue(
        playState({ acknowledged: false, status: StoreTransactionStatus.EXPIRED }),
      );
      await service.verifyPlayPurchase(USER, 'hf_gold_1m', 'tok');
      expect(subscriptions.apply).toHaveBeenCalled();
      expect(play.acknowledge).not.toHaveBeenCalled();
    });

    it('SUB-7: a failed acknowledge surfaces STORE_UNAVAILABLE so the client retries', async () => {
      play.fetchState.mockResolvedValue(playState({ acknowledged: false }));
      play.acknowledge.mockRejectedValue(playError(SubscriptionErrorCode.STORE_UNAVAILABLE));
      await expect(service.verifyPlayPurchase(USER, 'hf_gold_1m', 'tok')).rejects.toMatchObject({
        code: SubscriptionErrorCode.STORE_UNAVAILABLE,
      });
    });

    it('SUB-7: a pending purchase is INVALID_PURCHASE and grants nothing', async () => {
      play.fetchState.mockResolvedValue(playState({ pending: true }));
      await expect(service.verifyPlayPurchase(USER, 'hf_gold_1m', 'tok')).rejects.toMatchObject({
        code: SubscriptionErrorCode.INVALID_PURCHASE,
      });
      expect(subscriptions.apply).not.toHaveBeenCalled();
    });

    it('SUB-7: a token for another product is INVALID_PURCHASE', async () => {
      await expect(service.verifyPlayPurchase(USER, 'hf_plus_1m', 'tok')).rejects.toMatchObject({
        code: SubscriptionErrorCode.INVALID_PURCHASE,
      });
    });

    it('SUB-9: a purchase without an account id is INVALID_PURCHASE', async () => {
      play.fetchState.mockResolvedValue(playState({ accountToken: null }));
      await expect(service.verifyPlayPurchase(USER, 'hf_gold_1m', 'tok')).rejects.toMatchObject({
        code: SubscriptionErrorCode.INVALID_PURCHASE,
      });
    });

    it('SUB-9: a purchase bound to another member is PURCHASE_BELONGS_TO_ANOTHER_ACCOUNT', async () => {
      play.fetchState.mockResolvedValue(playState({ accountToken: uuid() }));
      await expect(service.verifyPlayPurchase(USER, 'hf_gold_1m', 'tok')).rejects.toMatchObject({
        code: SubscriptionErrorCode.PURCHASE_BELONGS_TO_ANOTHER_ACCOUNT,
      });
      expect(subscriptions.apply).not.toHaveBeenCalled();
    });

    it('SUB-7: Play errors from the lookup propagate', async () => {
      play.fetchState.mockRejectedValue(playError(SubscriptionErrorCode.INVALID_PURCHASE));
      await expect(service.verifyPlayPurchase(USER, 'hf_gold_1m', 'tok')).rejects.toMatchObject({
        code: SubscriptionErrorCode.INVALID_PURCHASE,
      });
    });

    describe('linked purchase (upgrade, downgrade, resubscribe)', () => {
      beforeEach(() => play.fetchState.mockResolvedValue(playState({ linkedPurchaseToken: 'old' })));

      it('SUB-7: ends the replaced purchase and its entitlement so one stays active', async () => {
        const old = storedTransaction({
          originalTransactionId: 'old',
          status: StoreTransactionStatus.ACTIVE,
        });
        prisma.storeTransaction.findUnique.mockResolvedValue(old);
        await service.verifyPlayPurchase(USER, 'hf_gold_1m', 'tok');
        expect(prisma.storeTransaction.findUnique).toHaveBeenCalledWith({
          where: { store_originalTransactionId: { store: STORE, originalTransactionId: 'old' } },
        });
        expect(prisma.storeTransaction.update).toHaveBeenCalledWith({
          where: { id: old.id },
          data: { status: StoreTransactionStatus.EXPIRED, autoRenew: false },
        });
        expect(prisma.entitlement.updateMany).toHaveBeenCalledWith({
          where: {
            transactionId: old.id,
            status: { in: [EntitlementStatus.ACTIVE, EntitlementStatus.GRACE] },
          },
          data: { status: EntitlementStatus.EXPIRED, expiresAt: TEST_NOW },
        });
        expect(entitlements.invalidate).toHaveBeenCalledWith(USER);
      });

      it.each([StoreTransactionStatus.GRACE, StoreTransactionStatus.ON_HOLD])(
        'ends a replaced purchase in %s',
        async (status) => {
          prisma.storeTransaction.findUnique.mockResolvedValue(storedTransaction({ status }));
          await service.verifyPlayPurchase(USER, 'hf_gold_1m', 'tok');
          expect(prisma.storeTransaction.update).toHaveBeenCalled();
        },
      );

      it('leaves a replaced purchase that already ended', async () => {
        prisma.storeTransaction.findUnique.mockResolvedValue(
          storedTransaction({ status: StoreTransactionStatus.EXPIRED }),
        );
        await service.verifyPlayPurchase(USER, 'hf_gold_1m', 'tok');
        expect(prisma.storeTransaction.update).not.toHaveBeenCalled();
        expect(entitlements.invalidate).not.toHaveBeenCalled();
      });

      it("SUB-8: never touches another member's purchase or an unknown token", async () => {
        prisma.storeTransaction.findUnique.mockResolvedValueOnce(storedTransaction({ userId: uuid() }));
        await service.verifyPlayPurchase(USER, 'hf_gold_1m', 'tok');
        prisma.storeTransaction.findUnique.mockResolvedValueOnce(null);
        await service.verifyPlayPurchase(USER, 'hf_gold_1m', 'tok');
        expect(prisma.storeTransaction.update).not.toHaveBeenCalled();
      });
    });
  });

  describe('restorePurchases', () => {
    it('SUB-10: re-verifies each token and answers the subscription', async () => {
      await expect(service.restorePurchases(USER, ['a', 'b'])).resolves.toBe(MY_SUB);
      expect(subscriptions.apply).toHaveBeenCalledTimes(2);
    });

    it('SUB-10: looks at 20 tokens at most', async () => {
      await service.restorePurchases(
        USER,
        Array.from({ length: 25 }, (_, i) => `t${i}`),
      );
      expect(play.fetchState).toHaveBeenCalledTimes(20);
    });

    it('SUB-10: skips tokens that fail when another one restores', async () => {
      play.fetchState
        .mockResolvedValueOnce(playState({ accountToken: uuid() }))
        .mockResolvedValueOnce(playState({ pending: true }))
        .mockResolvedValueOnce(playState({ accountToken: null }))
        .mockResolvedValueOnce(playState());
      await expect(service.restorePurchases(USER, ['a', 'b', 'c', 'd'])).resolves.toBe(MY_SUB);
      expect(subscriptions.apply).toHaveBeenCalledTimes(1);
    });

    it('SUB-10: throws the first failure when nothing was restored', async () => {
      play.fetchState
        .mockResolvedValueOnce(playState({ accountToken: uuid() }))
        .mockRejectedValueOnce(playError(SubscriptionErrorCode.INVALID_PURCHASE));
      await expect(service.restorePurchases(USER, ['a', 'b'])).rejects.toMatchObject({
        code: SubscriptionErrorCode.PURCHASE_BELONGS_TO_ANOTHER_ACCOUNT,
      });
    });

    it('SUB-10: STORE_UNAVAILABLE stops the restore', async () => {
      play.fetchState.mockRejectedValueOnce(playError(SubscriptionErrorCode.STORE_UNAVAILABLE));
      await expect(service.restorePurchases(USER, ['a', 'b'])).rejects.toMatchObject({
        code: SubscriptionErrorCode.STORE_UNAVAILABLE,
      });
      expect(play.fetchState).toHaveBeenCalledTimes(1);
    });

    it('SUB-10: an unexpected error is rethrown', async () => {
      subscriptions.apply.mockRejectedValue(new Error('db down'));
      await expect(service.restorePurchases(USER, ['a'])).rejects.toThrow('db down');
    });

    it('SUB-10: no tokens restores nothing and answers the subscription', async () => {
      await expect(service.restorePurchases(USER, [])).resolves.toBe(MY_SUB);
    });
  });

  describe('refresh', () => {
    it('SUB-14: re-reads a stored subscription and writes it for its member', async () => {
      const row = storedTransaction();
      await service.refresh(row);
      expect(play.fetchState).toHaveBeenCalledWith('tok');
      expect(subscriptions.apply).toHaveBeenCalledWith(USER, STORE, playState());
    });

    it('SUB-14: skips a pending purchase', async () => {
      play.fetchState.mockResolvedValue(playState({ pending: true }));
      await service.refresh(storedTransaction());
      expect(subscriptions.apply).not.toHaveBeenCalled();
    });
  });

  describe('handlePush', () => {
    const recordId = 'rec-1';

    beforeEach(() => {
      prisma.storeNotification.findUnique.mockResolvedValue(null);
      prisma.storeNotification.create.mockResolvedValue({ id: recordId } as never);
    });

    const expectProcessed = () =>
      expect(prisma.storeNotification.update).toHaveBeenCalledWith({
        where: { id: recordId },
        data: { processedAt: TEST_NOW },
      });

    it.each([
      ['no body', undefined],
      ['no message id', { message: { data: 'e30=' } }],
      ['no data', { message: { messageId: 'm' } }],
      [
        'data that is not JSON',
        { message: { messageId: 'm', data: Buffer.from('nope').toString('base64') } },
      ],
    ])('SUB-12: a malformed push (%s) is INVALID_PURCHASE', async (_label, body) => {
      await expect(service.handlePush(body as never)).rejects.toMatchObject({
        code: SubscriptionErrorCode.INVALID_PURCHASE,
      });
      expect(prisma.storeNotification.create).not.toHaveBeenCalled();
    });

    it('SUB-13: a subscription notification re-reads the state from Play and writes it', async () => {
      prisma.storeTransaction.findUnique.mockResolvedValue(storedTransaction());
      await service.handlePush(
        push({
          packageName: PACKAGE,
          subscriptionNotification: { notificationType: 2, purchaseToken: 'tok' },
        }),
      );
      expect(prisma.storeNotification.create).toHaveBeenCalledWith({
        data: {
          store: STORE,
          notificationId: 'm-1',
          type: 'SUBSCRIPTION_RENEWED',
          payload: {
            packageName: PACKAGE,
            subscriptionNotification: { notificationType: 2, purchaseToken: 'tok' },
          },
        },
      });
      expect(play.fetchState).toHaveBeenCalledWith('tok');
      expect(subscriptions.apply).toHaveBeenCalledWith(USER, STORE, playState());
      expectProcessed();
    });

    it('SUB-12: stores an unnamed notification type as TYPE_<n>', async () => {
      await service.handlePush(
        push({ packageName: PACKAGE, subscriptionNotification: { notificationType: 99 } }),
      );
      expect(prisma.storeNotification.create.mock.calls[0]![0].data.type).toBe('TYPE_99');
    });

    it.each([
      ['TEST', { testNotification: {} }],
      ['OTHER', {}],
    ])('SUB-12: records a %s notification and changes nothing', async (type, extra) => {
      await service.handlePush(push({ packageName: PACKAGE, ...extra }));
      expect(prisma.storeNotification.create.mock.calls[0]![0].data.type).toBe(type);
      expect(play.fetchState).not.toHaveBeenCalled();
      expectProcessed();
    });

    it('SUB-12: is idempotent on the Pub/Sub message id', async () => {
      prisma.storeNotification.findUnique.mockResolvedValue({
        id: recordId,
        processedAt: new Date(),
      } as never);
      await service.handlePush(
        push({
          packageName: PACKAGE,
          subscriptionNotification: { notificationType: 2, purchaseToken: 'tok' },
        }),
      );
      expect(prisma.storeNotification.findUnique).toHaveBeenCalledWith({
        where: { store_notificationId: { store: STORE, notificationId: 'm-1' } },
      });
      expect(play.fetchState).not.toHaveBeenCalled();
      expect(prisma.storeNotification.update).not.toHaveBeenCalled();
    });

    it('SUB-12: retries a stored but unprocessed notification without a second insert', async () => {
      prisma.storeNotification.findUnique.mockResolvedValue({ id: recordId, processedAt: null } as never);
      prisma.storeTransaction.findUnique.mockResolvedValue(storedTransaction());
      await service.handlePush(
        push({
          packageName: PACKAGE,
          subscriptionNotification: { notificationType: 2, purchaseToken: 'tok' },
        }),
      );
      expect(prisma.storeNotification.create).not.toHaveBeenCalled();
      expect(subscriptions.apply).toHaveBeenCalled();
      expectProcessed();
    });

    it('SUB-12: a concurrent delivery that won the insert (P2002) makes this one a no-op', async () => {
      prisma.storeNotification.create.mockRejectedValue(p2002());
      await service.handlePush(
        push({
          packageName: PACKAGE,
          subscriptionNotification: { notificationType: 2, purchaseToken: 'tok' },
        }),
      );
      expect(play.fetchState).not.toHaveBeenCalled();
      expect(prisma.storeNotification.update).not.toHaveBeenCalled();
    });

    it('SUB-12: any other insert failure propagates', async () => {
      prisma.storeNotification.create.mockRejectedValue(new Error('db down'));
      await expect(service.handlePush(push({ packageName: PACKAGE }))).rejects.toThrow('db down');
    });

    it('SUB-12: a notification for another package is recorded and ignored', async () => {
      await service.handlePush(
        push({
          packageName: 'com.other',
          subscriptionNotification: { notificationType: 2, purchaseToken: 'tok' },
        }),
      );
      expect(play.fetchState).not.toHaveBeenCalled();
      expectProcessed();
    });

    it('SUB-17: a REVOKED notification removes access at once', async () => {
      prisma.storeTransaction.findUnique.mockResolvedValue(storedTransaction());
      await service.handlePush(
        push({
          packageName: PACKAGE,
          subscriptionNotification: { notificationType: 12, purchaseToken: 'tok' },
        }),
      );
      expect(subscriptions.apply).toHaveBeenCalledWith(
        USER,
        STORE,
        expect.objectContaining({
          status: StoreTransactionStatus.REVOKED,
          revokedAt: TEST_NOW,
          autoRenew: false,
        }),
      );
    });

    it('SUB-9: a notification for a new purchase finds the member by the account id', async () => {
      prisma.storeTransaction.findUnique.mockResolvedValue(null);
      play.fetchState.mockResolvedValue(playState({ accountToken: USER.toUpperCase() }));
      prisma.user.findUnique.mockResolvedValue({ id: USER } as never);
      await service.handlePush(
        push({
          packageName: PACKAGE,
          subscriptionNotification: { notificationType: 4, purchaseToken: 'tok' },
        }),
      );
      expect(prisma.user.findUnique).toHaveBeenCalledWith({ where: { id: USER }, select: { id: true } });
      expect(subscriptions.apply).toHaveBeenCalledWith(USER, STORE, expect.anything());
    });

    it.each([
      ['no account id', null, null],
      ['an account id that is not a UUID', 'not-a-uuid', null],
      ['an account id with no member', USER, null],
    ])('SUB-9: a notification with %s writes nothing', async (_label, accountToken, user) => {
      prisma.storeTransaction.findUnique.mockResolvedValue(null);
      play.fetchState.mockResolvedValue(playState({ accountToken }));
      prisma.user.findUnique.mockResolvedValue(user);
      await service.handlePush(
        push({
          packageName: PACKAGE,
          subscriptionNotification: { notificationType: 4, purchaseToken: 'tok' },
        }),
      );
      expect(subscriptions.apply).not.toHaveBeenCalled();
      expectProcessed();
    });

    it('SUB-12: a pending purchase notification writes nothing', async () => {
      play.fetchState.mockResolvedValue(playState({ pending: true }));
      await service.handlePush(
        push({
          packageName: PACKAGE,
          subscriptionNotification: { notificationType: 4, purchaseToken: 'tok' },
        }),
      );
      expect(subscriptions.apply).not.toHaveBeenCalled();
    });

    it('SUB-17: a voided subscription is revoked from the stored row', async () => {
      const row = storedTransaction();
      prisma.storeTransaction.findUnique.mockResolvedValue(row);
      await service.handlePush(
        push({ packageName: PACKAGE, voidedPurchaseNotification: { purchaseToken: 'tok', productType: 1 } }),
      );
      expect(prisma.storeNotification.create.mock.calls[0]![0].data.type).toBe('VOIDED_PURCHASE');
      expect(play.fetchState).not.toHaveBeenCalled();
      expect(subscriptions.apply).toHaveBeenCalledWith(USER, STORE, {
        productId: row.productId,
        originalTransactionId: row.originalTransactionId,
        transactionId: row.transactionId,
        environment: row.environment,
        accountToken: USER,
        purchasedAt: row.purchasedAt,
        expiresAt: row.expiresAt,
        autoRenew: false,
        status: StoreTransactionStatus.REVOKED,
        graceExpiresAt: null,
        revokedAt: TEST_NOW,
        isTrial: false,
        offerType: null,
        payload: row.payload,
      });
      expectProcessed();
    });

    it('SUB-17: keeps the revocation time of an already revoked row', async () => {
      const revokedAt = new Date('2026-03-10T00:00:00.000Z');
      prisma.storeTransaction.findUnique.mockResolvedValue(storedTransaction({ revokedAt }));
      await service.handlePush(
        push({ packageName: PACKAGE, voidedPurchaseNotification: { purchaseToken: 'tok', productType: 1 } }),
      );
      expect(subscriptions.apply.mock.calls[0][2].revokedAt).toEqual(revokedAt);
    });

    it('SUB-17: a voided subscription we never stored is ignored', async () => {
      prisma.storeTransaction.findUnique.mockResolvedValue(null);
      await service.handlePush(
        push({ packageName: PACKAGE, voidedPurchaseNotification: { purchaseToken: 'tok', productType: 1 } }),
      );
      expect(subscriptions.apply).not.toHaveBeenCalled();
      expectProcessed();
    });

    it('SUB-46: a voided one-time product goes to the consumables refund', async () => {
      await service.handlePush(
        push({ packageName: PACKAGE, voidedPurchaseNotification: { purchaseToken: 'tok', productType: 2 } }),
      );
      expect(consumables.onPlayVoided).toHaveBeenCalledWith('tok');
      expect(subscriptions.apply).not.toHaveBeenCalled();
      expectProcessed();
    });

    it('SUB-12: a purchase that can never be accepted is dropped and marked processed', async () => {
      play.fetchState.mockRejectedValue(playError(SubscriptionErrorCode.INVALID_PURCHASE));
      await expect(
        service.handlePush(
          push({
            packageName: PACKAGE,
            subscriptionNotification: { notificationType: 2, purchaseToken: 'tok' },
          }),
        ),
      ).resolves.toBeUndefined();
      expectProcessed();
    });

    it('SUB-12: STORE_UNAVAILABLE is rethrown unprocessed so Pub/Sub retries', async () => {
      play.fetchState.mockRejectedValue(playError(SubscriptionErrorCode.STORE_UNAVAILABLE));
      await expect(
        service.handlePush(
          push({
            packageName: PACKAGE,
            subscriptionNotification: { notificationType: 2, purchaseToken: 'tok' },
          }),
        ),
      ).rejects.toMatchObject({ code: SubscriptionErrorCode.STORE_UNAVAILABLE });
      expect(prisma.storeNotification.update).not.toHaveBeenCalled();
    });

    it('SUB-12: an unexpected error is rethrown unprocessed', async () => {
      consumables.onPlayVoided.mockRejectedValue(new Error('db down'));
      await expect(
        service.handlePush(
          push({
            packageName: PACKAGE,
            voidedPurchaseNotification: { purchaseToken: 'tok', productType: 2 },
          }),
        ),
      ).rejects.toThrow('db down');
      expect(prisma.storeNotification.update).not.toHaveBeenCalled();
    });
  });
});
