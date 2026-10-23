import { Module } from '@nestjs/common';
import { NOTIFICATIONS_QUEUE } from './jobs/notifications.jobs';
import { MARKETING_QUEUE } from './jobs/marketing.jobs';
import { MarketingProcessor } from './jobs/marketing.processor';
import { NotificationsProcessor } from './jobs/notifications.processor';
import { ChatsModule } from '@modules/chats';
import { ProfilesModule } from '@modules/profiles';
import { AdminCampaignsResolver } from './marketing/marketing-admin.resolver';
import { CampaignsService } from './marketing/campaigns.service';
import { CampaignAudienceService } from './marketing/campaign-audience.service';
import { CampaignContentService } from './marketing/campaign-content.service';
import { CampaignDeliveryService } from './marketing/campaign-delivery.service';
import { CampaignDispatchService } from './marketing/campaign-dispatch.service';
import { CampaignPreviewService } from './marketing/campaign-preview.service';
import { CampaignReaderService } from './marketing/campaign-reader.service';
import { EmailEventsController } from './marketing/email-events.controller';
import { SesSnsAdapter } from './marketing/ses-sns.adapter';
import { MarketingConsentService } from './marketing/marketing-consent.service';
import { MarketingResolver } from './marketing/marketing.resolver';
import { UnsubscribeTokenService } from './marketing/unsubscribe-token.service';
import { NotificationsCron } from './jobs/notifications.cron';
import { NotificationsResolver } from './notifications.resolver';
import { NotificationsService } from './notifications.service';
import { PushDeliveryService } from './services/push-delivery.service';
import { registerQueue } from '@queue/core';

/**
 * Expo push for new match, new message and Super Like (notifications.md).
 * Listens to `match.created`, `message.sent` and `swipe.superLiked`, and to
 * sign-out and account events to drop tokens. The worker is
 * `jobs/notifications.processor.ts`.
 *
 * Also marketing email (notifications.md "Marketing email"): consent, campaigns, the one-click
 * unsubscribe and provider events, worker `jobs/marketing.processor.ts`.
 */
@Module({
  imports: [registerQueue(NOTIFICATIONS_QUEUE, MARKETING_QUEUE), ChatsModule, ProfilesModule],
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
    CampaignReaderService,
    CampaignAudienceService,
    CampaignContentService,
    CampaignsService,
    CampaignPreviewService,
    CampaignDeliveryService,
    CampaignDispatchService,
    MarketingResolver,
    AdminCampaignsResolver,
    MarketingProcessor,
  ],
  exports: [NotificationsService],
})
export class NotificationsModule {}
