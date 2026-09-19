import { forwardRef, Module } from '@nestjs/common';
import { S3Module } from '@core/s3/s3.module';
import { DiscoveryModule } from '../discovery/discovery.module';
import { PhotosModule } from '../photos/photos.module';
import { ProfilesModule } from '../profiles/profiles.module';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';
import { SwipesModule } from '../swipes/swipes.module';
import { LikesBlurService } from './likes-blur.service';
import { MatchesSwipeMatcher } from './matches-swipe.matcher';
import { MatchesResolver } from './matches.resolver';
import { MatchesService } from './matches.service';
import { SwipeMatchResolver } from './swipe-match.resolver';

/**
 * Mutual-like matches, likes-you, unmatch and the match realtime events.
 * `SwipesModule` binds `SWIPE_MATCHER` to `MatchesSwipeMatcher`; likes-you reads the plan
 * through subscriptions' `ENTITLEMENT_SERVICE`; the swipes forward reference is for the matcher.
 */
@Module({
  imports: [DiscoveryModule, PhotosModule, ProfilesModule, S3Module, SubscriptionsModule, forwardRef(() => SwipesModule)],
  providers: [MatchesService, MatchesResolver, SwipeMatchResolver, MatchesSwipeMatcher, LikesBlurService],
  exports: [MatchesService, MatchesSwipeMatcher],
})
export class MatchesModule {}
