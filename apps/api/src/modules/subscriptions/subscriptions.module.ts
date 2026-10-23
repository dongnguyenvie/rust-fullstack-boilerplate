import { Global, Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { AppStoreWebhookController } from './app-store-webhook.controller';
import { ENTITLEMENT_SERVICE } from '@core/entitlements/entitlement.port';
import { SubscriptionEntitlementService } from './entitlements';
import { BalanceService } from './consumables/balance.service';
import { ConsumablesService } from './consumables/consumables.service';
import { CodeAttemptsService } from './services/code-attempts.service';
import { EntitlementGrantsService } from './services/entitlement-grants.service';
import { PromoCodesService } from './promo/promo-codes.service';
import { ReferralsService } from './referrals/referrals.service';
import { SubscriptionsReferralsCron } from './jobs/subscriptions-referrals.cron';
import { AppStoreService } from './services/app-store.service';
import { GooglePlayPurchasesService } from './google-play/google-play-purchases.service';
import { GooglePlayWebhookController } from './google-play/google-play-webhook.controller';
import { GooglePlayService } from './google-play/google-play.service';
import { SubscriptionsExpiryCron } from './jobs/subscriptions-expiry.cron';
import { SubscriptionsReconcileCron } from './jobs/subscriptions-reconcile.cron';
import { SubscriptionsReconcileService } from './services/subscriptions-reconcile.service';
import { SubscriptionsResolver } from './subscriptions.resolver';
import { AdminSubscriptionsResolver } from './subscriptions-admin.resolver';
import { SubscriptionsService } from './subscriptions.service';
import { SubscriptionsAnalyticsListener } from './subscriptions-analytics.listener';
import { SubscriptionsPassportListener } from './subscriptions-passport.listener';
import { PassportModule } from '@modules/users';

/**
 * Plus / Gold products, App Store and Google Play verification and notifications, and the real
 * `ENTITLEMENT_SERVICE` (`@core/entitlements` port) that swipes (limits, rewind, super likes),
 * matches (likes-you) and passport inject. Global so modules below it get the port without
 * importing it (ENG-473). Real money only goes through the stores (P7).
 */
@Global()
@Module({
  imports: [ScheduleModule.forRoot(), PassportModule],
  controllers: [AppStoreWebhookController, GooglePlayWebhookController],
  providers: [
    SubscriptionsAnalyticsListener,
    SubscriptionsPassportListener,
    SubscriptionsService,
    SubscriptionsResolver,
    AdminSubscriptionsResolver,
    SubscriptionsExpiryCron,
    AppStoreService,
    GooglePlayService,
    GooglePlayPurchasesService,
    SubscriptionsReconcileService,
    SubscriptionsReconcileCron,
    SubscriptionEntitlementService,
    CodeAttemptsService,
    BalanceService,
    ConsumablesService,
    EntitlementGrantsService,
    PromoCodesService,
    ReferralsService,
    SubscriptionsReferralsCron,
    { provide: ENTITLEMENT_SERVICE, useExisting: SubscriptionEntitlementService },
  ],
  exports: [ENTITLEMENT_SERVICE, SubscriptionsService, BalanceService],
})
export class SubscriptionsModule {}
