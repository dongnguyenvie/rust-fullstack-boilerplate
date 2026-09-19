import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { AppStoreWebhookController } from './app-store-webhook.controller';
import { ENTITLEMENT_SERVICE, SubscriptionEntitlementService } from './entitlements';
import { AppStoreService } from './services/app-store.service';
import { SubscriptionsExpiryCron } from './subscriptions-expiry.cron';
import { SubscriptionsResolver } from './subscriptions.resolver';
import { SubscriptionsService } from './subscriptions.service';

/**
 * Plus / Gold products, App Store verification and notifications, and the real
 * `ENTITLEMENT_SERVICE` that swipes (limits, rewind, super likes) and matches
 * (likes-you) inject. Real money only goes through the stores (P7).
 */
@Module({
  imports: [ScheduleModule.forRoot()],
  controllers: [AppStoreWebhookController],
  providers: [
    SubscriptionsService,
    SubscriptionsResolver,
    SubscriptionsExpiryCron,
    AppStoreService,
    SubscriptionEntitlementService,
    { provide: ENTITLEMENT_SERVICE, useExisting: SubscriptionEntitlementService },
  ],
  exports: [ENTITLEMENT_SERVICE, SubscriptionsService],
})
export class SubscriptionsModule {}
