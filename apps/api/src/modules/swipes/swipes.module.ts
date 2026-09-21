import { forwardRef, Module } from '@nestjs/common';
import { DiscoveryModule } from '../discovery/discovery.module';
import { MatchesModule } from '../matches/matches.module';
import { MatchesSwipeMatcher } from '../matches/matches-swipe.matcher';
import { ProfilesModule } from '../profiles/profiles.module';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';
import { SafetySwipeGuard } from '../safety/services/safety-swipe-guard';
import { SwipeAllowanceService } from './services/swipe-allowance.service';
import { SwipesDiscoveryProvider } from './swipes-discovery.provider';
import { SWIPE_GUARD } from './swipe-guard';
import { SWIPE_MATCHER } from './swipe-matcher';
import { SwipesResolver } from './swipes.resolver';
import { SwipesService } from './swipes.service';

/**
 * Like, pass, super like, limits and rewind. `SWIPE_MATCHER` is the matches
 * module's; `ENTITLEMENT_SERVICE` is the subscriptions module's; `SWIPE_GUARD` is safety's
 * `SafetySwipeGuard` (global providers only, so no module import). Registers the swiped
 * exclusion and the liked / super-liked boosts with discovery.
 */
@Module({
  imports: [ProfilesModule, DiscoveryModule, SubscriptionsModule, forwardRef(() => MatchesModule)],
  providers: [
    SwipesService,
    SwipesResolver,
    SwipeAllowanceService,
    SwipesDiscoveryProvider,
    { provide: SWIPE_MATCHER, useExisting: MatchesSwipeMatcher },
    { provide: SWIPE_GUARD, useClass: SafetySwipeGuard },
  ],
  exports: [SwipesService, SWIPE_MATCHER],
})
export class SwipesModule {}
