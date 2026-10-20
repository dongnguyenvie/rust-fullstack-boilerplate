import { Injectable, Logger } from '@nestjs/common';
import { NotificationTypeV2 } from '@apple/app-store-server-library';
import type { JWSTransactionDecodedPayload } from '@apple/app-store-server-library';
import {
  CONSUMABLE_PRODUCTS,
  consumableProductById,
  ConsumableKind,
  SubscriptionStore,
  SubscriptionErrorCode,
} from '@repo/core';
import { SubscriptionError } from '../subscriptions.errors';
import { GooglePlayService } from '../google-play/google-play.service';
import { AppStoreService } from '../services/app-store.service';
import { BalanceService } from './balance.service';
import { Balances, ConsumableProduct } from '../dtos/consumable.dto';

/** `voidedPurchaseNotification.productType` for a one-time product. */
export const VOIDED_ONE_TIME = 2;

/**
 * SUB-42..46: verifies store consumables (App Store consumable, Play one-time product) and
 * credits or debits the `BalanceLedger`. Same trust rules as subscriptions: the server checks the
 * store's signature or API, the account token, and the catalog; the client never writes a balance.
 */
@Injectable()
export class ConsumablesService {
  private readonly logger = new Logger(ConsumablesService.name);

  constructor(
    private readonly appStore: AppStoreService,
    private readonly play: GooglePlayService,
    private readonly balance: BalanceService,
  ) {}

  products(): ConsumableProduct[] {
    return CONSUMABLE_PRODUCTS.map((p) => ({ productId: p.id, kind: p.kind, quantity: p.quantity }));
  }

  async balances(userId: string): Promise<Balances> {
    const b = await this.balance.balances(userId);
    return { superLikes: b[ConsumableKind.SUPER_LIKES], boosts: b[ConsumableKind.BOOSTS] };
  }

  /** SUB-42: verify a signed App Store transaction of a consumable and credit it once. */
  async verifyAppStoreConsumable(userId: string, signedTransaction: string): Promise<Balances> {
    const decoded = await this.appStore.verifyTransaction(signedTransaction);
    const pack = consumableProductById(decoded.productId ?? '');
    if (!pack) throw new SubscriptionError(SubscriptionErrorCode.UNKNOWN_PRODUCT);
    if (!decoded.transactionId || !decoded.appAccountToken)
      throw new SubscriptionError(SubscriptionErrorCode.INVALID_PURCHASE);
    if (decoded.appAccountToken.toLowerCase() !== userId.toLowerCase()) {
      throw new SubscriptionError(SubscriptionErrorCode.PURCHASE_BELONGS_TO_ANOTHER_ACCOUNT);
    }
    // A refunded transaction replayed by the device grants nothing.
    if (decoded.revocationDate) throw new SubscriptionError(SubscriptionErrorCode.INVALID_PURCHASE);
    await this.credit(userId, SubscriptionStore.APP_STORE, decoded.transactionId, pack.id);
    return this.balances(userId);
  }

  /** SUB-42: verify a Play one-time purchase token and credit it once. Pending purchases grant nothing yet. */
  async verifyPlayConsumable(userId: string, productId: string, purchaseToken: string): Promise<Balances> {
    const pack = consumableProductById(productId);
    if (!pack) throw new SubscriptionError(SubscriptionErrorCode.UNKNOWN_PRODUCT);
    const purchase = await this.play.fetchProduct(productId, purchaseToken);
    // 0 = purchased; 1 canceled, 2 pending.
    if (purchase.purchaseState !== 0) throw new SubscriptionError(SubscriptionErrorCode.INVALID_PURCHASE);
    if (!purchase.obfuscatedExternalAccountId)
      throw new SubscriptionError(SubscriptionErrorCode.INVALID_PURCHASE);
    if (purchase.obfuscatedExternalAccountId.toLowerCase() !== userId.toLowerCase()) {
      throw new SubscriptionError(SubscriptionErrorCode.PURCHASE_BELONGS_TO_ANOTHER_ACCOUNT);
    }
    await this.credit(userId, SubscriptionStore.PLAY_STORE, purchaseToken, pack.id);
    return this.balances(userId);
  }

  /** SUB-46 (Apple): a REFUND / REVOKE notification for a consumable debits the credit once. */
  async onAppStoreNotification(type: string, transaction: JWSTransactionDecodedPayload): Promise<void> {
    if (type !== NotificationTypeV2.REFUND && type !== NotificationTypeV2.REVOKE) return;
    if (transaction.transactionId) await this.refund(SubscriptionStore.APP_STORE, transaction.transactionId);
  }

  /** SUB-46 (Google): a voided one-time purchase debits the credit once. */
  async onPlayVoided(purchaseToken: string): Promise<void> {
    await this.refund(SubscriptionStore.PLAY_STORE, purchaseToken);
  }

  private async credit(
    userId: string,
    store: SubscriptionStore,
    transactionId: string,
    productId: string,
  ): Promise<void> {
    const pack = consumableProductById(productId)!;
    const existing = await this.balance.findPurchase(store, transactionId);
    // SUB-8 (same rule): a store transaction belongs to exactly one member.
    if (existing && existing.userId !== userId) {
      throw new SubscriptionError(SubscriptionErrorCode.PURCHASE_BELONGS_TO_ANOTHER_ACCOUNT);
    }
    if (existing) return;
    const created = await this.balance.credit(
      userId,
      pack.kind,
      pack.quantity,
      store,
      transactionId,
      productId,
    );
    if (!created) {
      // A concurrent verification won the insert; make sure it was this member's.
      const winner = await this.balance.findPurchase(store, transactionId);
      if (winner && winner.userId !== userId) {
        throw new SubscriptionError(SubscriptionErrorCode.PURCHASE_BELONGS_TO_ANOTHER_ACCOUNT);
      }
    }
  }

  private async refund(store: SubscriptionStore, transactionId: string): Promise<void> {
    const purchase = await this.balance.findPurchase(store, transactionId);
    if (!purchase) {
      this.logger.warn(`refund for an uncredited ${store} consumable ${transactionId} ignored`);
      return;
    }
    await this.balance.debit(
      purchase.userId,
      purchase.kind,
      purchase.delta,
      store,
      transactionId,
      purchase.productId,
    );
  }
}
