import type { StoreSubscriptionState } from '../services/app-store.service';

/** `purchases.subscriptionsv2` response, the fields we read. */
export interface PlaySubscriptionPurchaseV2 {
  startTime?: string;
  subscriptionState?: string;
  linkedPurchaseToken?: string;
  testPurchase?: Record<string, never>;
  acknowledgementState?: string;
  latestOrderId?: string;
  lineItems?: Array<{
    productId?: string;
    expiryTime?: string;
    autoRenewingPlan?: { autoRenewEnabled?: boolean };
    offerDetails?: { basePlanId?: string; offerId?: string; offerTags?: string[] };
  }>;
  externalAccountIdentifiers?: {
    obfuscatedExternalAccountId?: string;
  };
}

/** Pub/Sub push envelope of a Real-time Developer Notification. */
export interface PubSubPushBody {
  message?: { data?: string; messageId?: string; publishTime?: string };
  subscription?: string;
}

/** Decoded `message.data`. */
export interface DeveloperNotification {
  packageName?: string;
  eventTimeMillis?: string;
  subscriptionNotification?: { notificationType?: number; purchaseToken?: string; subscriptionId?: string };
  voidedPurchaseNotification?: { purchaseToken?: string; orderId?: string; productType?: number };
  testNotification?: unknown;
}

/** A Play subscription in our vocabulary, plus what the purchase replaced. */
export interface PlayState extends StoreSubscriptionState {
  /** Token of the purchase this one replaces (upgrade, downgrade, resubscribe). */
  linkedPurchaseToken: string | null;
  acknowledged: boolean;
  /** `PENDING` purchases (slow payment methods) grant nothing yet. */
  pending: boolean;
}

/** `purchases.products.get` (one-time products, SUB-42). */
export interface PlayProductPurchase {
  /** 0 purchased, 1 canceled, 2 pending. */
  purchaseState?: number;
  orderId?: string;
  purchaseTimeMillis?: string;
  /** 0 = real purchase, 1 = test. */
  purchaseType?: number;
  obfuscatedExternalAccountId?: string;
}
