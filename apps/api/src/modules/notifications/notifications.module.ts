import { Module } from '@nestjs/common';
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
import { NotificationsResolver } from './notifications.resolver';
import { NotificationsService } from './notifications.service';
import { PushDeliveryService } from './services/push-delivery.service';

/** Layer in the import order: this module imports only lower numbers (ENG-471). */
export const MODULE_LAYER = 120;

/**
 * Expo push for new match, new message and Super Like (notifications.md).
 * Listens to `match.created`, `message.sent` and `swipe.superLiked`, and to
 * sign-out and account events to drop tokens. Pushes go out on the `notifications` lane of `@jobs`.
 *
 * Also marketing email (notifications.md "Marketing email"): consent, campaigns, the one-click
 * unsubscribe and provider events; sends go out on the `marketing` lane.
 */
@Module({
  imports: [ChatsModule, ProfilesModule],
  controllers: [EmailEventsController],
  providers: [
    NotificationsService,
    PushDeliveryService,
    NotificationsResolver,
    SesSnsAdapter,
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
  ],
  exports: [NotificationsService, PushDeliveryService, CampaignDispatchService, CampaignDeliveryService],
})
export class NotificationsModule {}
