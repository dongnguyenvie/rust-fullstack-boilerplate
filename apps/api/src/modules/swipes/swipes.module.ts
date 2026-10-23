import { Module } from '@nestjs/common';
import { DiscoveryModule } from '@modules/discovery';
import { ProfilesModule } from '@modules/profiles';
import { SubscriptionsModule } from '@modules/subscriptions';
import { SwipeAllowanceService } from './services/swipe-allowance.service';
import { SwipesDiscoveryProvider } from './providers/swipes-discovery.provider';
import { SwipesResolver } from './swipes.resolver';
import { SwipesService } from './swipes.service';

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
    SwipesResolver,
    SwipeAllowanceService,
    SwipesDiscoveryProvider,
  ],
  exports: [SwipesService],
})
export class SwipesModule {}
