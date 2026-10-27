import { Module } from '@nestjs/common';
import { DiscoveryModule } from '@modules/discovery';
import { ProfilesModule } from '@modules/profiles';
import { SubscriptionsModule } from '@modules/subscriptions';
import { SentLikesService } from './services/sent-likes.service';
import { SwipeAllowanceService } from './services/swipe-allowance.service';
import { SwipeLimitsService } from './services/swipe-limits.service';
import { SwipeRewindService } from './services/swipe-rewind.service';
import { SwipesDiscoveryProvider } from './providers/swipes-discovery.provider';
import { SwipesResolver } from './swipes.resolver';
import { SwipesService } from './swipes.service';

/** Layer in the import order: this module imports only lower numbers (ENG-471). */
export const MODULE_LAYER = 70;

/**
 * Like, pass, super like, limits and rewind. Its ports are bound above it (ENG-473):
 * `SWIPE_MATCHER` by the matches module, `SWIPE_GUARD` by safety, `ENTITLEMENT_SERVICE`
 * by subscriptions. Registers the swiped exclusion and the liked / super-liked boosts
 * with discovery.
 */
@Module({
  imports: [ProfilesModule, DiscoveryModule, SubscriptionsModule],
  providers: [
    SwipesService,
    SwipeLimitsService,
    SwipeRewindService,
    SentLikesService,
    SwipesResolver,
    SwipeAllowanceService,
    SwipesDiscoveryProvider,
  ],
  exports: [SwipesService],
})
export class SwipesModule {}
