import { Injectable, Logger } from '@nestjs/common';
import {
  EntitlementStatus,
  StoreEnvironment,
  StoreOfferType,
  StoreTransactionStatus,
  SubscriptionStore,
  SubscriptionErrorCode,
} from '@repo/core';
import { Prisma, type StoreTransaction } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import { ConsumablesService, VOIDED_ONE_TIME } from '../consumables/consumables.service';
import { SubscriptionEntitlementService } from '../entitlements';
import type { MySubscription } from '../dtos/subscription.dto';
import { SubscriptionError } from '../subscriptions.errors';
import { SubscriptionsService } from '../subscriptions.service';
import { GooglePlayService } from './google-play.service';
import type { DeveloperNotification, PlayState, PubSubPushBody } from './google-play.types';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STORE = SubscriptionStore.PLAY_STORE;

/** `SubscriptionNotification.notificationType` values we name; the rest are stored as `TYPE_<n>`. */
const NOTIFICATION_TYPES: Record<number, string> = {
  1: 'SUBSCRIPTION_RECOVERED',
  2: 'SUBSCRIPTION_RENEWED',
  3: 'SUBSCRIPTION_CANCELED',
  4: 'SUBSCRIPTION_PURCHASED',
  5: 'SUBSCRIPTION_ON_HOLD',
  6: 'SUBSCRIPTION_IN_GRACE_PERIOD',
  7: 'SUBSCRIPTION_RESTARTED',
  8: 'SUBSCRIPTION_PRICE_CHANGE_CONFIRMED',
  9: 'SUBSCRIPTION_DEFERRED',
  10: 'SUBSCRIPTION_PAUSED',
  11: 'SUBSCRIPTION_PAUSE_SCHEDULE_CHANGED',
  12: 'SUBSCRIPTION_REVOKED',
  13: 'SUBSCRIPTION_EXPIRED',
  17: 'SUBSCRIPTION_ITEMS_CHANGED',
  20: 'SUBSCRIPTION_PENDING_PURCHASE_CANCELED',
};
const REVOKED_TYPE = 12;
/** `voidedPurchaseNotification.productType`: 1 is a subscription, 2 a one-time product. */
const VOIDED_SUBSCRIPTION = 1;

/**
 * Google Play side of subscriptions.md: SUB-7 purchase-token verification, SUB-10 restore,
 * SUB-12 Real-time Developer Notifications. Entitlements are written by `SubscriptionsService.apply`,
 * the same path as App Store purchases.
 */
@Injectable()
export class GooglePlayPurchasesService {
  private readonly logger = new Logger(GooglePlayPurchasesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly play: GooglePlayService,
    private readonly subscriptions: SubscriptionsService,
    private readonly entitlements: SubscriptionEntitlementService,
    private readonly consumables: ConsumablesService,
  ) {}

  /** SUB-7: verify a purchase token, bind it to the member, grant what it buys, then acknowledge it. */
  async verifyPlayPurchase(
    userId: string,
    productId: string,
    purchaseToken: string,
  ): Promise<MySubscription> {
    const state = await this.play.fetchState(purchaseToken);
    if (state.pending || state.productId !== productId) {
      throw new SubscriptionError(SubscriptionErrorCode.INVALID_PURCHASE);
    }
    // SUB-9: the purchase must carry this member's id as its obfuscated account id.
    if (!state.accountToken) throw new SubscriptionError(SubscriptionErrorCode.INVALID_PURCHASE);
    if (state.accountToken.toLowerCase() !== userId.toLowerCase()) {
      throw new SubscriptionError(SubscriptionErrorCode.PURCHASE_BELONGS_TO_ANOTHER_ACCOUNT);
    }
    await this.sync(userId, state);
    return this.subscriptions.mySubscription(userId);
  }

  /** SUB-10: re-run the verification for the tokens the device holds; skip the ones that fail. */
  async restorePurchases(userId: string, purchaseTokens: string[]): Promise<MySubscription> {
    let firstFailure: SubscriptionError | null = null;
    let restored = 0;
    for (const token of purchaseTokens.slice(0, 20)) {
      try {
        const state = await this.play.fetchState(token);
        if (state.pending || !state.accountToken)
          throw new SubscriptionError(SubscriptionErrorCode.INVALID_PURCHASE);
        if (state.accountToken.toLowerCase() !== userId.toLowerCase()) {
          throw new SubscriptionError(SubscriptionErrorCode.PURCHASE_BELONGS_TO_ANOTHER_ACCOUNT);
        }
        await this.sync(userId, state);
        restored += 1;
      } catch (error) {
        if (!(error instanceof SubscriptionError) || error.code === SubscriptionErrorCode.STORE_UNAVAILABLE)
          throw error;
        firstFailure ??= error;
      }
    }
    if (!restored && firstFailure) throw firstFailure;
    return this.subscriptions.mySubscription(userId);
  }

  /** Reconciliation (SUB-14): re-read one stored subscription from Play. */
  async refresh(transaction: StoreTransaction): Promise<void> {
    const state = await this.play.fetchState(transaction.originalTransactionId);
    if (state.pending) return;
    await this.sync(transaction.userId, state);
  }

  /**
   * SUB-12: one Pub/Sub push. The caller has verified the push JWT. Idempotent on `messageId`;
   * the notification only names the purchase token, the state is re-read from Play (SUB-13).
   */
  async handlePush(body: PubSubPushBody): Promise<void> {
    const messageId = body?.message?.messageId;
    if (!messageId || !body.message?.data)
      throw new SubscriptionError(SubscriptionErrorCode.INVALID_PURCHASE);
    let event: DeveloperNotification;
    try {
      event = JSON.parse(Buffer.from(body.message.data, 'base64').toString('utf8')) as DeveloperNotification;
    } catch {
      throw new SubscriptionError(SubscriptionErrorCode.INVALID_PURCHASE);
    }

    const sub = event.subscriptionNotification;
    const voided = event.voidedPurchaseNotification;
    const type = sub
      ? (NOTIFICATION_TYPES[sub.notificationType ?? 0] ?? `TYPE_${sub.notificationType}`)
      : voided
        ? 'VOIDED_PURCHASE'
        : event.testNotification
          ? 'TEST'
          : 'OTHER';

    const key = { store: STORE, notificationId: messageId };
    let record = await this.prisma.storeNotification.findUnique({ where: { store_notificationId: key } });
    if (record?.processedAt) return;
    record ??= await this.prisma.storeNotification
      .create({ data: { ...key, type, payload: JSON.parse(JSON.stringify(event)) as Prisma.InputJsonValue } })
      .catch((error: unknown) => {
        // A concurrent delivery of the same message won the insert.
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') return null;
        throw error;
      });
    if (!record) return;

    if (event.packageName && event.packageName === this.play.packageName) {
      try {
        if (sub?.purchaseToken)
          await this.onSubscriptionNotification(sub.purchaseToken, sub.notificationType);
        else if (voided?.purchaseToken && voided.productType === VOIDED_SUBSCRIPTION) {
          await this.onVoided(voided.purchaseToken);
        } else if (voided?.purchaseToken && voided.productType === VOIDED_ONE_TIME) {
          await this.consumables.onPlayVoided(voided.purchaseToken);
        }
      } catch (error) {
        // A purchase we can never accept is logged and acknowledged; anything transient is a 5xx so Pub/Sub retries.
        if (!(error instanceof SubscriptionError) || error.code === SubscriptionErrorCode.STORE_UNAVAILABLE)
          throw error;
        this.logger.warn(`Play notification ${messageId} (${type}) dropped: ${error.code}`);
      }
    } else if (event.packageName) {
      this.logger.warn(`Play notification ${messageId} for another package ${event.packageName} ignored`);
    }
    await this.prisma.storeNotification.update({
      where: { id: record.id },
      data: { processedAt: new Date() },
    });
  }

  private async onSubscriptionNotification(purchaseToken: string, notificationType: number | undefined) {
    const existing = await this.findTransaction(purchaseToken);
    let state = await this.play.fetchState(purchaseToken);
    if (state.pending) return;
    const userId = existing?.userId ?? (await this.userFromAccountId(state.accountToken));
    if (!userId) {
      this.logger.warn(`Play notification: no member for ${state.productId} purchase`);
      return;
    }
    if (notificationType === REVOKED_TYPE) {
      // SUB-17: removed immediately, as of the notification.
      state = { ...state, status: StoreTransactionStatus.REVOKED, revokedAt: new Date(), autoRenew: false };
    }
    await this.sync(userId, state);
  }

  /** A voided (refunded, charged-back) purchase loses access at once. */
  private async onVoided(purchaseToken: string): Promise<void> {
    const row = await this.findTransaction(purchaseToken);
    if (!row) return;
    const now = new Date();
    await this.subscriptions.apply(row.userId, STORE, {
      productId: row.productId,
      originalTransactionId: row.originalTransactionId,
      transactionId: row.transactionId,
      environment: row.environment as StoreEnvironment,
      accountToken: row.userId,
      purchasedAt: row.purchasedAt,
      expiresAt: row.expiresAt,
      autoRenew: false,
      status: StoreTransactionStatus.REVOKED,
      graceExpiresAt: null,
      revokedAt: row.revokedAt ?? now,
      isTrial: row.isTrial,
      offerType: row.offerType as StoreOfferType | null,
      payload: row.payload as Record<string, unknown>,
    });
  }

  /** Write the state, end the purchase it replaced, then acknowledge once access is recorded. */
  private async sync(userId: string, state: PlayState): Promise<void> {
    await this.subscriptions.apply(userId, STORE, state);
    if (state.linkedPurchaseToken) await this.endLinked(userId, state.linkedPurchaseToken);
    const grants =
      state.status === StoreTransactionStatus.ACTIVE || state.status === StoreTransactionStatus.GRACE;
    if (grants && !state.acknowledged)
      await this.play.acknowledge(state.productId, state.originalTransactionId);
  }

  /** Upgrade, downgrade or resubscribe: the old token ends so one entitlement stays active. */
  private async endLinked(userId: string, linkedToken: string): Promise<void> {
    const old = await this.findTransaction(linkedToken);
    if (!old || old.userId !== userId) return;
    const now = new Date();
    const ended = [
      StoreTransactionStatus.ACTIVE,
      StoreTransactionStatus.GRACE,
      StoreTransactionStatus.ON_HOLD,
    ];
    if (!ended.includes(old.status as StoreTransactionStatus)) return;
    await this.prisma.$transaction([
      this.prisma.storeTransaction.update({
        where: { id: old.id },
        data: { status: StoreTransactionStatus.EXPIRED, autoRenew: false },
      }),
      this.prisma.entitlement.updateMany({
        where: { transactionId: old.id, status: { in: [EntitlementStatus.ACTIVE, EntitlementStatus.GRACE] } },
        data: { status: EntitlementStatus.EXPIRED, expiresAt: now },
      }),
    ]);
    await this.entitlements.invalidate(userId);
  }

  private findTransaction(purchaseToken: string) {
    return this.prisma.storeTransaction.findUnique({
      where: { store_originalTransactionId: { store: STORE, originalTransactionId: purchaseToken } },
    });
  }

  private async userFromAccountId(accountId: string | null): Promise<string | null> {
    if (!accountId || !UUID.test(accountId)) return null;
    const user = await this.prisma.user.findUnique({
      where: { id: accountId.toLowerCase() },
      select: { id: true },
    });
    return user?.id ?? null;
  }
}
