import { Module } from '@nestjs/common';
import { DiscoveryModule } from '../discovery/discovery.module';
import { ProfilesModule } from '../profiles/profiles.module';
import { ENTITLEMENT_SERVICE, FreePlanEntitlementService } from './entitlements';
import { SwipeAllowanceService } from './services/swipe-allowance.service';
import { SwipesDiscoveryProvider } from './swipes-discovery.provider';
import { NoSwipeMatcher, SWIPE_MATCHER } from './swipe-matcher';
import { SwipesResolver } from './swipes.resolver';
import { SwipesService } from './swipes.service';

/**
 * Like, pass, super like, limits and rewind. `SWIPE_MATCHER` defaults to "no
 * match" until the matches module rebinds it; `ENTITLEMENT_SERVICE` defaults to
 * the free plan until subscriptions (M5) takes it over. Registers the swiped
 * exclusion and the liked / super-liked boosts with discovery.
 */
@Module({
  imports: [ProfilesModule, DiscoveryModule],
  providers: [
    SwipesService,
    SwipesResolver,
    SwipeAllowanceService,
    SwipesDiscoveryProvider,
    { provide: SWIPE_MATCHER, useClass: NoSwipeMatcher },
    { provide: ENTITLEMENT_SERVICE, useClass: FreePlanEntitlementService },
  ],
  exports: [SwipesService, SWIPE_MATCHER, ENTITLEMENT_SERVICE],
})
export class SwipesModule {}
