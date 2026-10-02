import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { QUEUE_NAMES } from '@modules/@queue/core';
import { MarketingProcessor } from '@modules/@queue/marketing/marketing.processor';
import { NotificationsProcessor } from '@modules/@queue/notifications/notifications.processor';
import { ChatsModule } from '../chats/chats.module';
import { ProfilesModule } from '../profiles/profiles.module';
import { AdminCampaignsResolver } from './marketing/admin-campaigns.resolver';
import { CampaignsService } from './marketing/campaigns.service';
import { EmailEventsController } from './marketing/email-events.controller';
import { SesSnsAdapter } from './marketing/ses-sns.adapter';
import { MarketingConsentService } from './marketing/marketing-consent.service';
import { MarketingResolver } from './marketing/marketing.resolver';
import { UnsubscribeTokenService } from './marketing/unsubscribe-token.service';
import { NotificationsCron } from './notifications.cron';
import { NotificationsResolver } from './notifications.resolver';
import { NotificationsService } from './notifications.service';
import { PushDeliveryService } from './push-delivery.service';

/**
 * Expo push for new match, new message and Super Like (notifications.md).
 * Listens to `match.created`, `message.sent` and `swipe.superLiked`, and to
 * sign-out and account events to drop tokens. The worker is
 * `@queue/notifications`.
 *
 * Also marketing email (notifications.md "Marketing email"): consent, campaigns, the one-click
 * unsubscribe and provider events, worker `@queue/marketing`.
 */
@Module({
  imports: [
    BullModule.registerQueue({ name: QUEUE_NAMES.notifications }, { name: QUEUE_NAMES.marketing }),
    ChatsModule,
    ProfilesModule,
  ],
  controllers: [EmailEventsController],
  providers: [
    NotificationsService,
    PushDeliveryService,
    NotificationsResolver,
    NotificationsCron,
    SesSnsAdapter,
    NotificationsProcessor,
    UnsubscribeTokenService,
    MarketingConsentService,
    CampaignsService,
    MarketingResolver,
    AdminCampaignsResolver,
    MarketingProcessor,
  ],
  exports: [NotificationsService],
})
export class NotificationsModule {}
