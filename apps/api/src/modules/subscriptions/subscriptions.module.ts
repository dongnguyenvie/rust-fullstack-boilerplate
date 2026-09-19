import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { AppStoreWebhookController } from './app-store-webhook.controller';
import { ENTITLEMENT_SERVICE, SubscriptionEntitlementService } from './entitlements';
import { AppStoreService } from './services/app-store.service';
import { GooglePlayPurchasesService } from './google-play/google-play-purchases.service';
import { GooglePlayWebhookController } from './google-play/google-play-webhook.controller';
import { GooglePlayService } from './google-play/google-play.service';
import { SubscriptionsExpiryCron } from './subscriptions-expiry.cron';
import { SubscriptionsReconcileCron } from './subscriptions-reconcile.cron';
import { SubscriptionsReconcileService } from './subscriptions-reconcile.service';
import { SubscriptionsResolver } from './subscriptions.resolver';
import { SubscriptionsService } from './subscriptions.service';

/**
 * Plus / Gold products, App Store and Google Play verification and notifications, and the real
 * `ENTITLEMENT_SERVICE` that swipes (limits, rewind, super likes) and matches
 * (likes-you) inject. Real money only goes through the stores (P7).
 */
@Module({
  imports: [ScheduleModule.forRoot()],
  controllers: [AppStoreWebhookController, GooglePlayWebhookController],
  providers: [
    SubscriptionsService,
    SubscriptionsResolver,
    SubscriptionsExpiryCron,
    AppStoreService,
    GooglePlayService,
    GooglePlayPurchasesService,
    SubscriptionsReconcileService,
    SubscriptionsReconcileCron,
    SubscriptionEntitlementService,
    { provide: ENTITLEMENT_SERVICE, useExisting: SubscriptionEntitlementService },
  ],
  exports: [ENTITLEMENT_SERVICE, SubscriptionsService],
})
export class SubscriptionsModule {}
