import { Injectable, Logger } from '@nestjs/common';
import { StoreTransactionStatus, SubscriptionStore } from '@repo/core';
import { PrismaService } from '@core/prisma/prisma.service';
import { RedisService } from '@core/redis/redis.service';
import { GooglePlayPurchasesService } from '../google-play/google-play-purchases.service';
import { AppStoreService } from './app-store.service';
import { RECONCILE_LOCK } from '../subscriptions.constants';
import { SubscriptionsService } from '../subscriptions.service';

const PAGE = 200;

/** SUB-14: re-reads every live subscription from its store so a missed notification heals. */
@Injectable()
export class SubscriptionsReconcileService {
  private readonly logger = new Logger(SubscriptionsReconcileService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly appStore: AppStoreService,
    private readonly googlePlay: GooglePlayPurchasesService,
    private readonly subscriptions: SubscriptionsService,
  ) {}

  /** Returns how many subscriptions were re-read. A store outage skips that subscription; the next run retries. */
  async reconcileAll(): Promise<number> {
    const token = `${process.pid}`;
    if (!(await this.redis.acquireLock(RECONCILE_LOCK.key, RECONCILE_LOCK.ttlS, token))) return 0;
    let count = 0;
    try {
      let cursor: string | undefined;
      for (;;) {
        const page = await this.prisma.storeTransaction.findMany({
          // On hold is included: the member may have paid since and a store notification may have been lost.
          where: {
            status: {
              in: [
                StoreTransactionStatus.ACTIVE,
                StoreTransactionStatus.GRACE,
                StoreTransactionStatus.ON_HOLD,
              ],
            },
          },
          orderBy: { id: 'asc' },
          take: PAGE,
          ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
        });
        for (const transaction of page) {
          try {
            if (transaction.store === SubscriptionStore.PLAY_STORE) {
              await this.googlePlay.refresh(transaction);
            } else {
              const state = await this.appStore.currentState({
                originalTransactionId: transaction.originalTransactionId,
                environment: transaction.environment === 'SANDBOX' ? 'Sandbox' : 'Production',
              });
              await this.subscriptions.apply(transaction.userId, SubscriptionStore.APP_STORE, state);
            }
            count += 1;
          } catch (error) {
            this.logger.warn(
              `reconcile failed for ${transaction.store} ${transaction.id}: ${(error as Error)?.message}`,
            );
          }
        }
        if (page.length < PAGE) break;
        cursor = page.at(-1)?.id;
      }
    } finally {
      await this.redis.releaseLockIfOwner(RECONCILE_LOCK.key, token);
    }
    return count;
  }
}
