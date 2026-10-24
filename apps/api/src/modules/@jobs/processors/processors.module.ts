import { Module } from '@nestjs/common';
import { AdminModule } from '@modules/admin';
import { ChatsModule } from '@modules/chats';
import { DiscoveryModule } from '@modules/discovery';
import { FilesModule } from '@modules/files';
import { MatchesModule } from '@modules/matches';
import { ModerationModule } from '@modules/moderation';
import { NotificationsModule } from '@modules/notifications';
import { ProfilesModule } from '@modules/profiles';
import { SafetyModule } from '@modules/safety';
import { SubscriptionsModule } from '@modules/subscriptions';
import { UsersModule } from '@modules/users';
import { ChatsProcessor } from './chats/chats.processor';
import { CallTimeoutHandler } from './chats/chats.handlers';
import { DiscoveryProcessor } from './discovery/discovery.processor';
import { TopPicksBatchHandler, TopPicksHandler } from './discovery/discovery.handlers';
import { HousekeepingProcessor } from './housekeeping/housekeeping.processor';
import { HOUSEKEEPING_HANDLERS } from './housekeeping/housekeeping.handlers';
import { JobSchedulesService } from './job-schedules.service';
import { MailProcessor } from './mail/mail.processor';
import { MailSendHandler } from './mail/mail.handlers';
import { MarketingProcessor } from './marketing/marketing.processor';
import { DispatchCampaignHandler, MarketingSendHandler } from './marketing/marketing.handlers';
import { MatchesProcessor } from './matches/matches.processor';
import { MatchExpireHandler } from './matches/matches.handlers';
import { MetricsProcessor } from './metrics/metrics.processor';
import { MetricsBackfillHandler, MetricsDailyHandler } from './metrics/metrics.handlers';
import { ModerationProcessor } from './moderation/moderation.processor';
import { EndSuspensionHandler, PhotoScreeningHandler } from './moderation/moderation.handlers';
import { NotificationsProcessor } from './notifications/notifications.processor';
import { PushHandler, ReceiptsHandler } from './notifications/notifications.handlers';
import { SupportProcessor } from './support/support.processor';
import { SupportSendEmailHandler } from './support/support.handlers';
import { UsersProcessor } from './users/users.processor';
import { BuildDataExportHandler, PurgeAccountHandler, RevokeAppleGrantHandler } from './users/users.handlers';

/**
 * ENG-487: every worker and the schedules. The top layer: it imports the domain modules whose
 * services the handlers call, through their barrels. ⛔ Imported once, by `AppModule` (and the
 * worker entry, ENG-488): a second import would start a second worker on each lane in the same process.
 */
@Module({
  imports: [
    AdminModule,
    ChatsModule,
    DiscoveryModule,
    FilesModule,
    MatchesModule,
    ModerationModule,
    NotificationsModule,
    ProfilesModule,
    SafetyModule,
    SubscriptionsModule,
    UsersModule,
  ],
  providers: [
    JobSchedulesService,
    ChatsProcessor,
    CallTimeoutHandler,
    DiscoveryProcessor,
    TopPicksHandler,
    TopPicksBatchHandler,
    HousekeepingProcessor,
    ...HOUSEKEEPING_HANDLERS,
    MailProcessor,
    MailSendHandler,
    MarketingProcessor,
    DispatchCampaignHandler,
    MarketingSendHandler,
    MatchesProcessor,
    MatchExpireHandler,
    MetricsProcessor,
    MetricsDailyHandler,
    MetricsBackfillHandler,
    ModerationProcessor,
    PhotoScreeningHandler,
    EndSuspensionHandler,
    NotificationsProcessor,
    PushHandler,
    ReceiptsHandler,
    SupportProcessor,
    SupportSendEmailHandler,
    UsersProcessor,
    PurgeAccountHandler,
    RevokeAppleGrantHandler,
    BuildDataExportHandler,
  ],
})
export class ProcessorsModule {}
