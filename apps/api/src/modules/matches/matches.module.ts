import { Global, Module } from '@nestjs/common';
import { S3Module } from '@core/s3/s3.module';
import { MATCHES_QUEUE } from './jobs/matches.jobs';
import { MatchesProcessor } from './jobs/matches.processor';
import { DiscoveryModule } from '@modules/discovery';
import { LikesBlurService, PhotosModule } from '@modules/photos';
import { ProfilesModule } from '@modules/profiles';
import { SubscriptionsModule } from '@modules/subscriptions';
import { SWIPE_MATCHER } from '@modules/swipes';
import { MatchExpiryCron } from './jobs/match-expiry.cron';
import { LikesYouService } from './services/likes-you.service';
import { MatchCreationService } from './services/match-creation.service';
import { MatchExpiryService } from './services/match-expiry.service';
import { MatchReaderService } from './services/match-reader.service';
import { MatchesSwipeMatcher } from './services/matches-swipe.matcher';
import { MatchesResolver } from './matches.resolver';
import { MatchesService } from './matches.service';
import { SwipeMatchResolver } from './matches-swipe-match.resolver';
import { MatchesAnalyticsListener } from './matches-analytics.listener';
import { registerQueue } from '@queue/core';

/**
 * Mutual-like matches, likes-you, unmatch and the match realtime events.
 * Binds swipes' `SWIPE_MATCHER` to `MatchesSwipeMatcher` and is global so swipes gets it
 * without importing this module (ENG-473); likes-you reads the plan through
 * `ENTITLEMENT_SERVICE`. Expiring matches (MAT-60..65) run on the `matches` queue,
 * worker in `./jobs/matches.processor.ts`.
 */
@Global()
@Module({
  imports: [
    registerQueue(MATCHES_QUEUE),
    DiscoveryModule,
    PhotosModule,
    ProfilesModule,
    S3Module,
    SubscriptionsModule,
  ],
  providers: [
    MatchesAnalyticsListener,
    MatchesService,
    MatchReaderService,
    MatchCreationService,
    LikesYouService,
    MatchesResolver,
    SwipeMatchResolver,
    MatchesSwipeMatcher,
    { provide: SWIPE_MATCHER, useExisting: MatchesSwipeMatcher },
    LikesBlurService,
    MatchExpiryService,
    MatchExpiryCron,
    MatchesProcessor,
  ],
  exports: [MatchesService, MatchExpiryService, SWIPE_MATCHER],
})
export class MatchesModule {}
