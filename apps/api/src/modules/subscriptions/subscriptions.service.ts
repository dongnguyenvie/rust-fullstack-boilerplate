import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2, OnEvent } from '@nestjs/event-emitter';
import { NotificationTypeV2, Subtype } from '@apple/app-store-server-library';
import {
  EntitlementSource,
  EntitlementStatus,
  consumableProductById,
  StoreTransactionStatus,
  SUBSCRIPTION_PRODUCTS,
  subscriptionProductById,
  SubscriptionStore,
  SubscriptionTier,
  SubscriptionErrorCode,
} from '@repo/core';
import { Prisma, type StoreTransaction } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import { RedisService } from '@core/redis/redis.service';
import { USER_EVENTS, type UserLifecycleEvent } from '@modules/users/users.events';
import { BalanceService } from './consumables/balance.service';
import { ConsumablesService } from './consumables/consumables.service';
import { SubscriptionEntitlementService } from './entitlements';
import { GooglePlayService } from './google-play/google-play.service';
import { AppStoreService, type StoreSubscriptionState } from './services/app-store.service';
import { MySubscription, SubscriptionProduct } from './dtos/subscription.dto';
import { EXPIRY_SWEEP_LOCK, MANAGEMENT_URLS } from './subscriptions.constants';
import { SUBSCRIPTION_EVENTS, type SubscriptionEvent } from './subscriptions.events';
import { SubscriptionError } from './subscriptions.errors';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Notification types that change a subscription (SUB-12); anything else is stored and acknowledged. */
const HANDLED_NOTIFICATIONS = new Set<string>([
  NotificationTypeV2.SUBSCRIBED,
  NotificationTypeV2.DID_RENEW,
  NotificationTypeV2.DID_CHANGE_RENEWAL_STATUS,
  NotificationTypeV2.DID_FAIL_TO_RENEW,
  NotificationTypeV2.GRACE_PERIOD_EXPIRED,
  NotificationTypeV2.EXPIRED,
  NotificationTypeV2.REFUND,
  NotificationTypeV2.REVOKE,
  // Plan and renewal-date changes carry no new access of their own but refresh the stored state.
  NotificationTypeV2.DID_CHANGE_RENEWAL_PREF,
  NotificationTypeV2.REFUND_REVERSED,
  NotificationTypeV2.RENEWAL_EXTENDED,
]);

const FREE_SUBSCRIPTION: MySubscription = {
  plan: SubscriptionTier.FREE,
  status: null,
  expiresAt: null,
  willRenew: false,
  store: null,
  managementUrl: null,
  isTrial: false,
  source: null,
};

const ENTITLEMENT_OF: Record<StoreTransactionStatus, EntitlementStatus> = {
  [StoreTransactionStatus.ACTIVE]: EntitlementStatus.ACTIVE,
  [StoreTransactionStatus.GRACE]: EntitlementStatus.GRACE,
  [StoreTransactionStatus.ON_HOLD]: EntitlementStatus.EXPIRED,
  [StoreTransactionStatus.EXPIRED]: EntitlementStatus.EXPIRED,
  [StoreTransactionStatus.REVOKED]: EntitlementStatus.REVOKED,
};

@Injectable()
export class SubscriptionsService {
  private readonly logger = new Logger(SubscriptionsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly events: EventEmitter2,
    private readonly appStore: AppStoreService,
    private readonly entitlements: SubscriptionEntitlementService,
    private readonly consumables: ConsumablesService,
    private readonly balances: BalanceService,
    private readonly play: GooglePlayService,
  ) {}

  /** The paywall catalog. Prices come from the store, not from here (SUB-5). */
  products(): SubscriptionProduct[] {
    return SUBSCRIPTION_PRODUCTS.map((p) => ({
      productId: p.id,
      plan: p.tier,
      periodMonths: p.periodMonths,
    }));
  }

  /** Plan, status and renewal of the highest current entitlement; the free plan has no store details. */
  async mySubscription(userId: string): Promise<MySubscription> {
    const plan = await this.entitlements.planOf(userId);
    if (plan === SubscriptionTier.FREE) {
      return { ...FREE_SUBSCRIPTION, plan };
    }
    const row = await this.prisma.entitlement.findFirst({
      where: {
        userId,
        plan,
        status: { in: [EntitlementStatus.ACTIVE, EntitlementStatus.GRACE] },
        expiresAt: { gt: new Date() },
      },
      orderBy: { expiresAt: 'desc' },
    });
    if (!row) return { ...FREE_SUBSCRIPTION, plan };
    // SUB-30: a promo or referral grant has no store behind it.
    if (!row.transactionId) {
      return {
        ...FREE_SUBSCRIPTION,
        plan,
        status: row.status as EntitlementStatus,
        expiresAt: row.expiresAt,
        source: row.source as EntitlementSource,
      };
    }
    const transaction = await this.prisma.storeTransaction.findUnique({ where: { id: row.transactionId } });
    if (!transaction) return { ...FREE_SUBSCRIPTION, plan };
    const store = transaction.store as SubscriptionStore;
    return {
      plan,
      status: row.status as EntitlementStatus,
      expiresAt: row.expiresAt,
      willRenew: transaction.autoRenew && row.status === EntitlementStatus.ACTIVE,
      store,
      managementUrl: MANAGEMENT_URLS[store],
      isTrial: transaction.isTrial,
      source: EntitlementSource.STORE,
    };
  }

  /** SUB-7: verify a signed App Store transaction, bind it to the member and grant what it buys. */
  async verifyAppStorePurchase(userId: string, signedTransaction: string): Promise<MySubscription> {
    const decoded = await this.appStore.verifyTransaction(signedTransaction);
    // SUB-9: the purchase must carry this member's id as its account token.
    if (!decoded.appAccountToken) throw new SubscriptionError(SubscriptionErrorCode.INVALID_PURCHASE);
    if (decoded.appAccountToken.toLowerCase() !== userId.toLowerCase()) {
      throw new SubscriptionError(SubscriptionErrorCode.PURCHASE_BELONGS_TO_ANOTHER_ACCOUNT);
    }
    const state = await this.appStore.currentState(decoded);
    await this.apply(userId, SubscriptionStore.APP_STORE, state);
    return this.mySubscription(userId);
  }

  /**
   * SUB-10: re-run the verification for the transactions the device holds. A transaction that
   * belongs to someone else or fails verification is skipped; the call fails only if nothing worked.
   */
  async restorePurchases(
    userId: string,
    store: SubscriptionStore,
    signedTransactions: string[],
  ): Promise<MySubscription> {
    // Play tokens are restored by GooglePlayPurchasesService (the resolver routes by store).
    if (store === SubscriptionStore.PLAY_STORE) return this.mySubscription(userId);
    let firstFailure: SubscriptionError | null = null;
    let restored = 0;
    for (const signed of signedTransactions.slice(0, 20)) {
      try {
        await this.verifyAppStorePurchase(userId, signed);
        restored += 1;
      } catch (error) {
        if (!(error instanceof SubscriptionError) || error.code === SubscriptionErrorCode.STORE_UNAVAILABLE)
          throw error;
        firstFailure ??= error;
      }
    }
    if (!restored && firstFailure) throw firstFailure;
    return this.mySubscription(userId);
  }

  /**
   * SUB-12, SUB-13: App Store Server Notification v2. The payload only tells us which
   * subscription changed; the state itself is read from the App Store Server API.
   * Idempotent on `notificationUUID`. Throws `invalidPurchase` for a forged payload.
   */
  async handleAppStoreNotification(signedPayload: string): Promise<void> {
    const notification = await this.appStore.verifyNotification(signedPayload);
    const notificationId = notification.notificationUUID;
    const type = notification.notificationType;
    if (!notificationId || !type) throw new SubscriptionError(SubscriptionErrorCode.INVALID_PURCHASE);

    const key = { store: SubscriptionStore.APP_STORE, notificationId };
    let record = await this.prisma.storeNotification.findUnique({ where: { store_notificationId: key } });
    if (record?.processedAt) return;
    record ??= await this.prisma.storeNotification
      .create({
        data: {
          ...key,
          type,
          subtype: notification.subtype ?? null,
          payload: JSON.parse(JSON.stringify(notification)) as Prisma.InputJsonValue,
        },
      })
      .catch((error: unknown) => {
        // A concurrent delivery of the same notification won the insert.
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') return null;
        throw error;
      });
    if (!record) return;

    if (HANDLED_NOTIFICATIONS.has(type)) await this.applyNotification(type, notification);
    await this.prisma.storeNotification.update({
      where: { id: record.id },
      data: { processedAt: new Date() },
    });
  }

  /** SUB-15: ends entitlements past their end. A late renewal is looked up first so a missed notification self-heals (SUB-14). */
  async sweepExpired(): Promise<number> {
    const token = `${process.pid}`;
    if (!(await this.redis.acquireLock(EXPIRY_SWEEP_LOCK.key, EXPIRY_SWEEP_LOCK.ttlS, token))) return 0;
    try {
      const due = await this.prisma.entitlement.findMany({
        where: {
          status: { in: [EntitlementStatus.ACTIVE, EntitlementStatus.GRACE] },
          expiresAt: { lte: new Date() },
        },
        take: 500,
      });
      for (const entitlement of due) {
        try {
          if (entitlement.transactionId) await this.expire(entitlement.userId, entitlement.transactionId);
          else await this.endGrant(entitlement.userId, entitlement.id);
        } catch (error) {
          this.logger.warn(`expiry failed for entitlement ${entitlement.id}: ${(error as Error)?.message}`);
        }
      }
      return due.length;
    } finally {
      await this.redis.releaseLockIfOwner(EXPIRY_SWEEP_LOCK.key, token);
    }
  }

  /** SUB-30: a promo or referral grant simply runs out. */
  private async endGrant(userId: string, entitlementId: string): Promise<void> {
    const before = await this.entitlements.planFromDatabase(userId);
    await this.prisma.entitlement.updateMany({
      where: { id: entitlementId, status: EntitlementStatus.ACTIVE, expiresAt: { lte: new Date() } },
      data: { status: EntitlementStatus.EXPIRED },
    });
    await this.afterChange(userId, before, null, null);
  }

  /** ACC-61: the purge removes the member's entitlements and store links. */
  @OnEvent(USER_EVENTS.purged)
  async onUserPurged({ userId }: UserLifecycleEvent): Promise<void> {
    try {
      await this.prisma.$transaction([
        this.prisma.entitlement.deleteMany({ where: { userId } }),
        this.prisma.storeTransaction.deleteMany({ where: { userId } }),
      ]);
      await this.balances.purge(userId);
      await this.entitlements.invalidate(userId);
    } catch (error) {
      this.logger.warn(`purge of subscriptions failed for ${userId}: ${(error as Error)?.message}`);
    }
  }

  private async applyNotification(
    type: string,
    notification: Awaited<ReturnType<AppStoreService['verifyNotification']>>,
  ): Promise<void> {
    const signedTransaction = notification.data?.signedTransactionInfo;
    if (!signedTransaction) return;
    const decoded = await this.appStore.verifyTransaction(signedTransaction);
    const originalTransactionId = decoded.originalTransactionId ?? decoded.transactionId;
    if (!originalTransactionId) return;
    // SUB-46: a consumable's refund debits the balance; it has no subscription state.
    if (consumableProductById(decoded.productId ?? '')) {
      await this.consumables.onAppStoreNotification(type, decoded);
      return;
    }

    const existing = await this.prisma.storeTransaction.findUnique({
      where: { store_originalTransactionId: { store: SubscriptionStore.APP_STORE, originalTransactionId } },
    });
    const userId = existing?.userId ?? (await this.userFromAccountToken(decoded.appAccountToken));
    if (!userId) {
      this.logger.warn(
        `notification ${notification.notificationUUID}: no member for ${originalTransactionId}`,
      );
      return;
    }

    let state = await this.appStore.currentState(decoded, notification.data?.signedRenewalInfo);
    if (type === NotificationTypeV2.REFUND || type === NotificationTypeV2.REVOKE) {
      // SUB-17: removed immediately, as of the notification.
      state = { ...state, status: StoreTransactionStatus.REVOKED, revokedAt: state.revokedAt ?? new Date() };
    } else if (
      type === NotificationTypeV2.DID_FAIL_TO_RENEW &&
      notification.subtype !== Subtype.GRACE_PERIOD
    ) {
      // No grace period: access ends now unless the store lookup already says so.
      if (state.status === StoreTransactionStatus.ACTIVE && state.expiresAt.getTime() <= Date.now()) {
        state = { ...state, status: StoreTransactionStatus.ON_HOLD };
      }
    }
    await this.apply(userId, SubscriptionStore.APP_STORE, state);
  }

  private async userFromAccountToken(token: string | undefined): Promise<string | null> {
    if (!token || !UUID.test(token)) return null;
    const user = await this.prisma.user.findUnique({
      where: { id: token.toLowerCase() },
      select: { id: true },
    });
    return user?.id ?? null;
  }

  /** Refresh one past-due transaction from the store, then end whatever is still past due. */
  private async expire(userId: string, transactionId: string): Promise<void> {
    const transaction = await this.prisma.storeTransaction.findUnique({ where: { id: transactionId } });
    if (!transaction) return;
    try {
      if (transaction.store === SubscriptionStore.PLAY_STORE) {
        // SUB-15: a Play row is re-read from Play; a pending purchase is left as it is.
        const state = await this.play.fetchState(transaction.originalTransactionId);
        if (state.pending) return;
        await this.apply(userId, SubscriptionStore.PLAY_STORE, state);
        return;
      }
      const state = await this.appStore.currentState({
        originalTransactionId: transaction.originalTransactionId,
        environment: transaction.environment === 'SANDBOX' ? 'Sandbox' : 'Production',
      });
      await this.apply(userId, transaction.store as SubscriptionStore, state);
      return;
    } catch (error) {
      this.logger.warn(
        `reconcile failed for ${transaction.originalTransactionId}: ${(error as Error)?.message}`,
      );
    }
    const before = await this.entitlements.planFromDatabase(userId);
    const now = new Date();
    await this.prisma.$transaction([
      this.prisma.storeTransaction.update({
        where: { id: transaction.id },
        data: { status: StoreTransactionStatus.EXPIRED },
      }),
      this.prisma.entitlement.updateMany({
        where: {
          transactionId: transaction.id,
          status: { in: [EntitlementStatus.ACTIVE, EntitlementStatus.GRACE] },
          expiresAt: { lte: now },
        },
        data: { status: EntitlementStatus.EXPIRED },
      }),
    ]);
    await this.afterChange(userId, before, transaction.productId, transaction.store);
  }

  /** Upsert the transaction and the entitlement it grants, drop the cache, then announce started / ended. */
  async apply(userId: string, store: SubscriptionStore, state: StoreSubscriptionState): Promise<void> {
    const product = subscriptionProductById(state.productId);
    if (!product) throw new SubscriptionError(SubscriptionErrorCode.UNKNOWN_PRODUCT);

    const before = await this.entitlements.planFromDatabase(userId);
    try {
      await this.write(userId, store, state, product.tier);
    } catch (error) {
      // A concurrent verification inserted the same subscription first; the second pass updates it.
      if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002')) throw error;
      await this.write(userId, store, state, product.tier);
    }
    await this.afterChange(userId, before, state.productId, store);
  }

  private write(
    userId: string,
    store: SubscriptionStore,
    state: StoreSubscriptionState,
    plan: SubscriptionTier,
  ) {
    const entitlementStatus = ENTITLEMENT_OF[state.status];
    const entitlementEnd =
      state.status === StoreTransactionStatus.GRACE
        ? (state.graceExpiresAt ?? state.expiresAt)
        : state.status === StoreTransactionStatus.REVOKED
          ? (state.revokedAt ?? new Date())
          : state.expiresAt;

    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.storeTransaction.findUnique({
        where: { store_originalTransactionId: { store, originalTransactionId: state.originalTransactionId } },
      });
      // SUB-8: one store subscription belongs to exactly one member.
      if (existing && existing.userId !== userId) {
        throw new SubscriptionError(SubscriptionErrorCode.PURCHASE_BELONGS_TO_ANOTHER_ACCOUNT);
      }
      const data = {
        productId: state.productId,
        transactionId: state.transactionId,
        environment: state.environment,
        purchasedAt: state.purchasedAt,
        expiresAt: state.expiresAt,
        autoRenew: state.autoRenew,
        status: state.status,
        revokedAt: state.revokedAt,
        isTrial: state.isTrial,
        offerType: state.offerType,
        payload: JSON.parse(JSON.stringify(state.payload)) as Prisma.InputJsonValue,
      };
      const transaction: StoreTransaction = existing
        ? await tx.storeTransaction.update({ where: { id: existing.id }, data })
        : await tx.storeTransaction.create({
            data: { ...data, userId, store, originalTransactionId: state.originalTransactionId },
          });
      await tx.entitlement.upsert({
        where: { transactionId: transaction.id },
        create: {
          userId,
          plan,
          transactionId: transaction.id,
          startsAt: state.purchasedAt,
          expiresAt: entitlementEnd,
          status: entitlementStatus,
        },
        update: { plan, expiresAt: entitlementEnd, status: entitlementStatus },
      });
      return transaction;
    });
  }

  async afterChange(
    userId: string,
    before: SubscriptionTier,
    productId: string | null,
    store: string | null,
  ): Promise<void> {
    await this.entitlements.invalidate(userId);
    const after = await this.entitlements.planFromDatabase(userId);
    if (before === SubscriptionTier.FREE && after !== SubscriptionTier.FREE) {
      this.events.emit(SUBSCRIPTION_EVENTS.started, {
        userId,
        plan: after,
        productId,
        store,
      } satisfies SubscriptionEvent);
    } else if (before !== SubscriptionTier.FREE && after === SubscriptionTier.FREE) {
      this.events.emit(SUBSCRIPTION_EVENTS.ended, {
        userId,
        plan: before,
        productId,
        store,
      } satisfies SubscriptionEvent);
    }
  }
}
