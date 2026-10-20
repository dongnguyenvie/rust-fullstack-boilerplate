import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  AppStoreServerAPIClient,
  Environment,
  SignedDataVerifier,
  Status,
  VerificationException,
  VerificationStatus,
  type JWSRenewalInfoDecodedPayload,
  type JWSTransactionDecodedPayload,
  type ResponseBodyV2DecodedPayload,
} from '@apple/app-store-server-library';
import { StoreEnvironment, StoreOfferType, StoreTransactionStatus, SubscriptionErrorCode } from '@repo/core';
import { SubscriptionError } from '../subscriptions.errors';

/** One store subscription as the store reports it, in our vocabulary. */
export interface StoreSubscriptionState {
  productId: string;
  originalTransactionId: string;
  transactionId: string;
  environment: StoreEnvironment;
  /** The `appAccountToken` set at purchase time (SUB-9); the member id. */
  accountToken: string | null;
  purchasedAt: Date;
  expiresAt: Date;
  autoRenew: boolean;
  status: StoreTransactionStatus;
  /** End of the billing grace period while `status` is GRACE. */
  graceExpiresAt: Date | null;
  revokedAt: Date | null;
  /** SUB-25: free-trial introductory offer period. */
  isTrial: boolean;
  offerType: StoreOfferType | null;
  payload: Record<string, unknown>;
}

interface AppStoreConfig {
  bundleId: string;
  issuerId: string;
  keyId: string;
  privateKey: string;
  environment: 'Production' | 'Sandbox';
  appAppleId?: number;
  rootCertificates: string[];
}

const ENVIRONMENT_OF: Record<string, StoreEnvironment> = {
  [Environment.PRODUCTION]: StoreEnvironment.PRODUCTION,
  [Environment.SANDBOX]: StoreEnvironment.SANDBOX,
};

const STATUS_OF: Record<number, StoreTransactionStatus> = {
  [Status.ACTIVE]: StoreTransactionStatus.ACTIVE,
  [Status.EXPIRED]: StoreTransactionStatus.EXPIRED,
  [Status.BILLING_RETRY]: StoreTransactionStatus.ON_HOLD,
  [Status.BILLING_GRACE_PERIOD]: StoreTransactionStatus.GRACE,
  [Status.REVOKED]: StoreTransactionStatus.REVOKED,
};

/**
 * Apple side of SUB-7, SUB-12 and SUB-13: signature verification of signed
 * transactions and notifications, and the App Store Server API lookup of the
 * current subscription state. Production accepts Sandbox signed data as well,
 * because App Review and TestFlight purchases are sandbox ones.
 */
/** SUB-25: Apple's `offerType` 1, 2, 3. */
const APPLE_OFFER_TYPE: Record<number, StoreOfferType> = {
  1: StoreOfferType.INTRODUCTORY,
  2: StoreOfferType.PROMOTIONAL,
  3: StoreOfferType.OFFER_CODE,
};

@Injectable()
export class AppStoreService {
  private readonly logger = new Logger(AppStoreService.name);
  private readonly config: AppStoreConfig;
  private readonly verifiers = new Map<Environment, SignedDataVerifier>();
  private readonly clients = new Map<Environment, AppStoreServerAPIClient>();

  constructor(configService: ConfigService) {
    this.config = configService.get<AppStoreConfig>('appStore') as AppStoreConfig;
  }

  /** Verified transaction. Rejects anything not signed by Apple or made for another app. */
  async verifyTransaction(signedTransaction: string): Promise<JWSTransactionDecodedPayload> {
    return this.verifyWithAnyEnvironment((verifier) =>
      verifier.verifyAndDecodeTransaction(signedTransaction),
    );
  }

  /** Verified notification v2 payload; throws `SubscriptionError(invalidPurchase)` on a forged one. */
  async verifyNotification(signedPayload: string): Promise<ResponseBodyV2DecodedPayload> {
    return this.verifyWithAnyEnvironment((verifier) => verifier.verifyAndDecodeNotification(signedPayload));
  }

  /**
   * SUB-13: the subscription's current state from the App Store Server API.
   * Without API credentials (local development) the state is derived from the
   * signed transaction alone, which is still signature-verified.
   */
  async currentState(
    transaction: JWSTransactionDecodedPayload,
    renewalHint?: string | null,
  ): Promise<StoreSubscriptionState> {
    const originalTransactionId = transaction.originalTransactionId ?? transaction.transactionId;
    if (!originalTransactionId) throw new SubscriptionError(SubscriptionErrorCode.INVALID_PURCHASE);
    const environment = this.environmentOf(transaction);
    const client = this.clientFor(environment);
    if (!client)
      return this.fromSignedData(transaction, renewalHint ? await this.decodeRenewal(renewalHint) : null);

    try {
      const response = await client.getAllSubscriptionStatuses(originalTransactionId);
      for (const group of response.data ?? []) {
        for (const item of group.lastTransactions ?? []) {
          if (item.originalTransactionId !== originalTransactionId || !item.signedTransactionInfo) continue;
          const latest = await this.verifyTransaction(item.signedTransactionInfo);
          const renewal = item.signedRenewalInfo ? await this.decodeRenewal(item.signedRenewalInfo) : null;
          const status = STATUS_OF[item.status as number];
          return this.fromSignedData(latest, renewal, status);
        }
      }
    } catch (error) {
      if (error instanceof SubscriptionError) throw error;
      this.logger.warn(`App Store status lookup failed: ${(error as Error)?.message}`);
      throw new SubscriptionError(SubscriptionErrorCode.STORE_UNAVAILABLE);
    }
    throw new SubscriptionError(SubscriptionErrorCode.INVALID_PURCHASE);
  }

  private fromSignedData(
    transaction: JWSTransactionDecodedPayload,
    renewal: JWSRenewalInfoDecodedPayload | null,
    storeStatus?: StoreTransactionStatus,
  ): StoreSubscriptionState {
    const now = Date.now();
    const expiresMs = transaction.expiresDate ?? 0;
    const revokedMs = transaction.revocationDate ?? null;
    const graceMs = renewal?.gracePeriodExpiresDate ?? null;
    let status = storeStatus;
    if (!status) {
      if (revokedMs) status = StoreTransactionStatus.REVOKED;
      else if (expiresMs > now) status = StoreTransactionStatus.ACTIVE;
      else if (graceMs && graceMs > now) status = StoreTransactionStatus.GRACE;
      else status = StoreTransactionStatus.EXPIRED;
    }
    return {
      productId: transaction.productId ?? '',
      originalTransactionId: (transaction.originalTransactionId ?? transaction.transactionId) as string,
      transactionId: transaction.transactionId as string,
      environment: this.environmentOf(transaction),
      accountToken: transaction.appAccountToken ?? null,
      purchasedAt: new Date(transaction.purchaseDate ?? now),
      expiresAt: new Date(expiresMs),
      // 1 = will renew; unknown renewal info keeps the previous assumption.
      autoRenew: renewal ? renewal.autoRenewStatus === 1 : status === StoreTransactionStatus.ACTIVE,
      status,
      graceExpiresAt: status === StoreTransactionStatus.GRACE && graceMs ? new Date(graceMs) : null,
      revokedAt: revokedMs
        ? new Date(revokedMs)
        : status === StoreTransactionStatus.REVOKED
          ? new Date()
          : null,
      isTrial: transaction.offerType === 1 && transaction.offerDiscountType === 'FREE_TRIAL',
      offerType: APPLE_OFFER_TYPE[transaction.offerType as number] ?? null,
      payload: { transaction, renewal },
    };
  }

  private async decodeRenewal(signedRenewalInfo: string): Promise<JWSRenewalInfoDecodedPayload | null> {
    try {
      return await this.verifyWithAnyEnvironment((verifier) =>
        verifier.verifyAndDecodeRenewalInfo(signedRenewalInfo),
      );
    } catch (error) {
      if (error instanceof SubscriptionError && error.code === SubscriptionErrorCode.INVALID_PURCHASE)
        return null;
      throw error;
    }
  }

  private environmentOf(transaction: JWSTransactionDecodedPayload): StoreEnvironment {
    return ENVIRONMENT_OF[transaction.environment as string] ?? StoreEnvironment.PRODUCTION;
  }

  private environments(): Environment[] {
    return this.config.environment === 'Production'
      ? [Environment.PRODUCTION, Environment.SANDBOX]
      : [Environment.SANDBOX];
  }

  private async verifyWithAnyEnvironment<T>(run: (verifier: SignedDataVerifier) => Promise<T>): Promise<T> {
    let failure: unknown;
    for (const environment of this.environments()) {
      const verifier = this.verifierFor(environment);
      if (!verifier) throw new SubscriptionError(SubscriptionErrorCode.STORE_UNAVAILABLE);
      try {
        return await run(verifier);
      } catch (error) {
        failure = error;
        // Only a wrong environment moves on to the next one; anything else is final.
        if (
          !(error instanceof VerificationException) ||
          error.status !== VerificationStatus.INVALID_ENVIRONMENT
        )
          break;
      }
    }
    if (failure instanceof VerificationException) {
      this.logger.warn(`App Store signed data rejected: ${VerificationStatus[failure.status]}`);
    }
    throw new SubscriptionError(SubscriptionErrorCode.INVALID_PURCHASE);
  }

  private verifierFor(environment: Environment): SignedDataVerifier | null {
    const existing = this.verifiers.get(environment);
    if (existing) return existing;
    const { bundleId, rootCertificates, appAppleId } = this.config;
    if (!bundleId || !rootCertificates.length) return null;
    if (environment === Environment.PRODUCTION && !appAppleId) return null;
    const verifier = new SignedDataVerifier(
      rootCertificates.map((cert) => Buffer.from(cert, 'base64')),
      true,
      environment,
      bundleId,
      appAppleId,
    );
    this.verifiers.set(environment, verifier);
    return verifier;
  }

  private clientFor(environment: StoreEnvironment): AppStoreServerAPIClient | null {
    const target = environment === StoreEnvironment.SANDBOX ? Environment.SANDBOX : Environment.PRODUCTION;
    const existing = this.clients.get(target);
    if (existing) return existing;
    const { bundleId, issuerId, keyId, privateKey } = this.config;
    if (!bundleId || !issuerId || !keyId || !privateKey) return null;
    const client = new AppStoreServerAPIClient(privateKey, keyId, issuerId, bundleId, target);
    this.clients.set(target, client);
    return client;
  }
}
