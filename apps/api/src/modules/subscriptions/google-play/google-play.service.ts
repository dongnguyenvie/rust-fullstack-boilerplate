import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GoogleAuth, OAuth2Client } from 'google-auth-library';
import { StoreEnvironment, StoreOfferType, StoreTransactionStatus, SubscriptionErrorCode } from '@repo/core';
import { SubscriptionError } from '../subscriptions.errors';
import type { PlayProductPurchase, PlayState, PlaySubscriptionPurchaseV2 } from './google-play.types';

interface GooglePlayConfig {
  packageName: string;
  /** Service account JSON, decoded from base64. */
  serviceAccount: string;
  /** Pub/Sub push: the endpoint URL the JWT is minted for. */
  pubsubAudience: string;
  /** Pub/Sub push: the service account the push subscription signs as. */
  pubsubServiceAccountEmail: string;
}

const API = 'https://androidpublisher.googleapis.com/androidpublisher/v3/applications';

/**
 * Google side of SUB-7, SUB-12 and SUB-13: Play Developer API lookups
 * (`purchases.subscriptionsv2.get`), acknowledge, and the Pub/Sub push JWT check.
 */
@Injectable()
export class GooglePlayService {
  private readonly logger = new Logger(GooglePlayService.name);
  private readonly config: GooglePlayConfig;
  private readonly oauth = new OAuth2Client();
  private auth: GoogleAuth | null = null;

  constructor(configService: ConfigService) {
    this.config = configService.get<GooglePlayConfig>('googlePlay') as GooglePlayConfig;
  }

  get packageName(): string {
    return this.config.packageName;
  }

  /** The Pub/Sub push JWT: Google-signed, audience = endpoint URL, email = the configured service account. */
  async verifyPushToken(authorization: string | undefined): Promise<boolean> {
    const { pubsubAudience, pubsubServiceAccountEmail } = this.config;
    const idToken = /^Bearer\s+(.+)$/i.exec(authorization ?? '')?.[1];
    if (!idToken || !pubsubAudience || !pubsubServiceAccountEmail) return false;
    try {
      const ticket = await this.oauth.verifyIdToken({ idToken, audience: pubsubAudience });
      const payload = ticket.getPayload();
      return (
        payload?.email_verified === true &&
        payload.email?.toLowerCase() === pubsubServiceAccountEmail.toLowerCase()
      );
    } catch {
      return false;
    }
  }

  /** The subscription as Play reports it now. A token Play does not know is `INVALID_PURCHASE`. */
  async fetchState(purchaseToken: string): Promise<PlayState> {
    const purchase = await this.call<PlaySubscriptionPurchaseV2>(
      'GET',
      `purchases/subscriptionsv2/tokens/${encodeURIComponent(purchaseToken)}`,
    );
    return this.toState(purchaseToken, purchase);
  }

  /** SUB-42: a one-time product purchase as Play reports it now. */
  fetchProduct(productId: string, purchaseToken: string): Promise<PlayProductPurchase> {
    return this.call<PlayProductPurchase>(
      'GET',
      `purchases/products/${encodeURIComponent(productId)}/tokens/${encodeURIComponent(purchaseToken)}`,
    );
  }

  /** Acknowledge within the 3-day window or Play refunds the purchase. */
  async acknowledge(productId: string, purchaseToken: string): Promise<void> {
    await this.call(
      'POST',
      `purchases/subscriptions/${encodeURIComponent(productId)}/tokens/${encodeURIComponent(purchaseToken)}:acknowledge`,
      {},
    );
  }

  private toState(purchaseToken: string, purchase: PlaySubscriptionPurchaseV2): PlayState {
    const line = purchase.lineItems?.[0];
    if (!line?.productId || !line.expiryTime)
      throw new SubscriptionError(SubscriptionErrorCode.INVALID_PURCHASE);
    const now = Date.now();
    const expiresAt = new Date(line.expiryTime);
    const raw = purchase.subscriptionState ?? '';
    const tags = line.offerDetails?.offerTags ?? [];
    const pending = raw === 'SUBSCRIPTION_STATE_PENDING';

    let status: StoreTransactionStatus;
    switch (raw) {
      case 'SUBSCRIPTION_STATE_ACTIVE':
        status = StoreTransactionStatus.ACTIVE;
        break;
      // Cancelled by the member: access runs to the end of the paid period.
      case 'SUBSCRIPTION_STATE_CANCELED':
        status = expiresAt.getTime() > now ? StoreTransactionStatus.ACTIVE : StoreTransactionStatus.EXPIRED;
        break;
      case 'SUBSCRIPTION_STATE_IN_GRACE_PERIOD':
        status = StoreTransactionStatus.GRACE;
        break;
      // On hold and paused: no access until the member pays or resumes.
      case 'SUBSCRIPTION_STATE_ON_HOLD':
      case 'SUBSCRIPTION_STATE_PAUSED':
        status = StoreTransactionStatus.ON_HOLD;
        break;
      default:
        status = StoreTransactionStatus.EXPIRED;
    }
    if (status === StoreTransactionStatus.ACTIVE && expiresAt.getTime() <= now)
      status = StoreTransactionStatus.EXPIRED;

    return {
      productId: line.productId,
      originalTransactionId: purchaseToken,
      transactionId: purchase.latestOrderId ?? purchaseToken,
      environment: purchase.testPurchase ? StoreEnvironment.SANDBOX : StoreEnvironment.PRODUCTION,
      accountToken: purchase.externalAccountIdentifiers?.obfuscatedExternalAccountId ?? null,
      purchasedAt: new Date(purchase.startTime ?? now),
      expiresAt,
      autoRenew:
        raw === 'SUBSCRIPTION_STATE_ACTIVE' || raw === 'SUBSCRIPTION_STATE_IN_GRACE_PERIOD'
          ? line.autoRenewingPlan?.autoRenewEnabled !== false
          : false,
      status,
      graceExpiresAt: status === StoreTransactionStatus.GRACE ? expiresAt : null,
      revokedAt: null,
      // SUB-25: the offer's tags carry the convention `trial` / `promo`.
      isTrial: tags.includes('trial'),
      offerType: tags.includes('trial')
        ? StoreOfferType.INTRODUCTORY
        : tags.includes('promo')
          ? StoreOfferType.OFFER_CODE
          : null,
      payload: { purchase },
      linkedPurchaseToken: purchase.linkedPurchaseToken ?? null,
      acknowledged: purchase.acknowledgementState === 'ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED',
      pending,
    };
  }

  private async call<T>(method: 'GET' | 'POST', path: string, data?: unknown): Promise<T> {
    const client = await this.client();
    try {
      const response = await client.request<T>({
        url: `${API}/${encodeURIComponent(this.config.packageName)}/${path}`,
        method,
        data,
      });
      return response.data;
    } catch (error) {
      const status = (error as { response?: { status?: number }; status?: number })?.response?.status;
      // 400 / 404 / 410: Play does not know the token for this package (forged, other app, too old).
      if (status === 400 || status === 404 || status === 410) {
        throw new SubscriptionError(SubscriptionErrorCode.INVALID_PURCHASE);
      }
      this.logger.warn(`Play Developer API ${method} failed: ${(error as Error)?.message}`);
      throw new SubscriptionError(SubscriptionErrorCode.STORE_UNAVAILABLE);
    }
  }

  private async client() {
    const { packageName, serviceAccount } = this.config;
    if (!packageName || !serviceAccount) throw new SubscriptionError(SubscriptionErrorCode.STORE_UNAVAILABLE);
    try {
      this.auth ??= new GoogleAuth({
        credentials: JSON.parse(serviceAccount) as Record<string, unknown>,
        scopes: ['https://www.googleapis.com/auth/androidpublisher'],
      });
      return await this.auth.getClient();
    } catch (error) {
      this.logger.warn(`Play service account unusable: ${(error as Error)?.message}`);
      throw new SubscriptionError(SubscriptionErrorCode.STORE_UNAVAILABLE);
    }
  }
}
