import { StoreTransactionStatus, SubscriptionErrorCode, SubscriptionStore } from '@repo/core';
import type { StoreTransaction } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import { RedisService } from '@core/redis/redis.service';
import {
  createPrismaMock,
  createRedisServiceFake,
  createTestingModule,
  uuid,
  type PrismaMock,
} from '@test/index';
import { GooglePlayPurchasesService } from '../google-play/google-play-purchases.service';
import { RECONCILE_LOCK } from '../subscriptions.constants';
import { SubscriptionError } from '../subscriptions.errors';
import { SubscriptionsService } from '../subscriptions.service';
import { AppStoreService } from './app-store.service';
import { SubscriptionsReconcileService } from './subscriptions-reconcile.service';

function row(o: Partial<StoreTransaction> = {}): StoreTransaction {
  return {
    id: uuid(),
    userId: uuid(),
    store: SubscriptionStore.APP_STORE,
    originalTransactionId: `orig-${uuid()}`,
    environment: 'PRODUCTION',
    status: StoreTransactionStatus.ACTIVE,
    ...o,
  } as StoreTransaction;
}

describe('SubscriptionsReconcileService (SUB-14)', () => {
  let service: SubscriptionsReconcileService;
  let prisma: PrismaMock;
  let redis: RedisService;
  let appStore: { currentState: jest.Mock };
  let googlePlay: { refresh: jest.Mock };
  let subscriptions: { apply: jest.Mock };

  beforeEach(async () => {
    prisma = createPrismaMock();
    prisma.storeTransaction.findMany.mockResolvedValue([]);
    redis = createRedisServiceFake();
    appStore = { currentState: jest.fn().mockResolvedValue({ productId: 'hf_gold_1m' }) };
    googlePlay = { refresh: jest.fn() };
    subscriptions = { apply: jest.fn() };
    const module = await createTestingModule(
      [SubscriptionsReconcileService],
      [
        { token: PrismaService, useValue: prisma },
        { token: RedisService, useValue: redis },
        { token: AppStoreService, useValue: appStore },
        { token: GooglePlayPurchasesService, useValue: googlePlay },
        { token: SubscriptionsService, useValue: subscriptions },
      ],
    );
    service = module.get(SubscriptionsReconcileService);
  });

  it('SUB-14: does nothing while another instance holds the lock', async () => {
    await redis.acquireLock(RECONCILE_LOCK.key, RECONCILE_LOCK.ttlS, 'other');
    await expect(service.reconcileAll()).resolves.toBe(0);
    expect(prisma.storeTransaction.findMany).not.toHaveBeenCalled();
  });

  it('SUB-14: reads active, grace and on-hold subscriptions in id order', async () => {
    await service.reconcileAll();
    expect(prisma.storeTransaction.findMany).toHaveBeenCalledWith({
      where: {
        status: {
          in: [StoreTransactionStatus.ACTIVE, StoreTransactionStatus.GRACE, StoreTransactionStatus.ON_HOLD],
        },
      },
      orderBy: { id: 'asc' },
      take: 200,
    });
  });

  it('SUB-14: an App Store subscription is re-read from the App Store Server API and applied', async () => {
    const tx = row({ environment: 'SANDBOX' });
    prisma.storeTransaction.findMany.mockResolvedValue([tx]);
    const state = { productId: 'hf_plus_1m' };
    appStore.currentState.mockResolvedValue(state);
    await expect(service.reconcileAll()).resolves.toBe(1);
    expect(appStore.currentState).toHaveBeenCalledWith({
      originalTransactionId: tx.originalTransactionId,
      environment: 'Sandbox',
    });
    expect(subscriptions.apply).toHaveBeenCalledWith(tx.userId, SubscriptionStore.APP_STORE, state);
  });

  it('SUB-14: a Play subscription is re-read from Play', async () => {
    const tx = row({ store: SubscriptionStore.PLAY_STORE });
    prisma.storeTransaction.findMany.mockResolvedValue([tx]);
    await expect(service.reconcileAll()).resolves.toBe(1);
    expect(googlePlay.refresh).toHaveBeenCalledWith(tx);
    expect(appStore.currentState).not.toHaveBeenCalled();
  });

  it('SUB-14: a store outage skips that subscription and the run goes on', async () => {
    const [a, b] = [row({ environment: 'PRODUCTION' }), row()];
    prisma.storeTransaction.findMany.mockResolvedValue([a, b]);
    appStore.currentState.mockRejectedValueOnce(
      new SubscriptionError(SubscriptionErrorCode.STORE_UNAVAILABLE),
    );
    await expect(service.reconcileAll()).resolves.toBe(1);
    expect(appStore.currentState).toHaveBeenNthCalledWith(1, {
      originalTransactionId: a.originalTransactionId,
      environment: 'Production',
    });
    expect(subscriptions.apply).toHaveBeenCalledWith(
      b.userId,
      SubscriptionStore.APP_STORE,
      expect.anything(),
    );
  });

  it('SUB-14: pages through every row with a cursor', async () => {
    const first = Array.from({ length: 200 }, () => row({ store: SubscriptionStore.PLAY_STORE }));
    const second = [row({ store: SubscriptionStore.PLAY_STORE })];
    prisma.storeTransaction.findMany.mockResolvedValueOnce(first).mockResolvedValueOnce(second);
    await expect(service.reconcileAll()).resolves.toBe(201);
    expect(prisma.storeTransaction.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ cursor: { id: first.at(-1)?.id }, skip: 1, take: 200 }),
    );
  });

  it('SUB-14: releases the lock, also when reading fails', async () => {
    prisma.storeTransaction.findMany.mockRejectedValue(new Error('db down'));
    await expect(service.reconcileAll()).rejects.toThrow('db down');
    await expect(redis.acquireLock(RECONCILE_LOCK.key, RECONCILE_LOCK.ttlS, 'next')).resolves.toBeTruthy();
  });
});
