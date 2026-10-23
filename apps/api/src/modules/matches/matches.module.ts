import { BullModule } from '@nestjs/bullmq';
import { forwardRef, Module } from '@nestjs/common';
import { S3Module } from '@core/s3/s3.module';
import { QUEUE_NAMES } from '@queue/core';
import { MatchesProcessor } from '@queue/matches/matches.processor';
import { DiscoveryModule } from '@modules/discovery/discovery.module';
import { PhotosModule } from '@modules/photos/photos.module';
import { ProfilesModule } from '@modules/profiles/profiles.module';
import { SubscriptionsModule } from '@modules/subscriptions/subscriptions.module';
import { SwipesModule } from '@modules/swipes/swipes.module';
import { LikesBlurService } from './services/likes-blur.service';
import { MatchExpiryCron } from './jobs/match-expiry.cron';
import { MatchExpiryService } from './services/match-expiry.service';
import { MatchesSwipeMatcher } from './services/matches-swipe.matcher';
import { MatchesResolver } from './matches.resolver';
import { MatchesService } from './matches.service';
import { SwipeMatchResolver } from './matches-swipe-match.resolver';
import { MatchesAnalyticsListener } from './matches-analytics.listener';

/**
 * Mutual-like matches, likes-you, unmatch and the match realtime events.
 * `SwipesModule` binds `SWIPE_MATCHER` to `MatchesSwipeMatcher`; likes-you reads the plan
 * through subscriptions' `ENTITLEMENT_SERVICE`; the swipes forward reference is for the matcher.
 * Expiring matches (MAT-60..65) run on the `matches` queue, worker in `@queue/matches`.
 */
@Module({
  imports: [
    BullModule.registerQueue({ name: QUEUE_NAMES.matches }),
    DiscoveryModule,
    PhotosModule,
    ProfilesModule,
    S3Module,
    SubscriptionsModule,
    forwardRef(() => SwipesModule),
  ],
  providers: [
    MatchesAnalyticsListener,
    MatchesService,
    MatchesResolver,
    SwipeMatchResolver,
    MatchesSwipeMatcher,
    LikesBlurService,
    MatchExpiryService,
    MatchExpiryCron,
    MatchesProcessor,
  ],
  exports: [MatchesService, MatchesSwipeMatcher],
})
export class MatchesModule {}
