import { Module } from '@nestjs/common';
import { S3Module } from '@core/s3/s3.module';
import { LikesBlurService, PhotosModule } from '@modules/photos';
import { ProfilesModule } from '@modules/profiles';
import { SubscriptionsModule } from '@modules/subscriptions';
import { PassportModule } from '@modules/users';
import { BoostService } from './services/boost.service';
import { DiscoveryExclusions } from './providers/discovery-exclusion.provider';
import { DiscoveryResolver } from './discovery.resolver';
import { DiscoveryService } from './discovery.service';
import { IncognitoDiscoveryProvider } from './providers/incognito-discovery.provider';
import { TopPicksService } from './services/top-picks.service';

/** Layer in the import order: this module imports only lower numbers (ENG-471). */
export const MODULE_LAYER = 60;

/**
 * The card deck. Swipes, matches and safety register a `DiscoveryExclusionProvider`
 * on `DiscoveryExclusions`; until then nobody is excluded. Incognito (DIS-91) is
 * registered here, gated by `ENTITLEMENT_SERVICE`, and so are Boosts
 * (DIS-100..105), whose allowance is the plan's `BOOSTS` quota. Passport
 * (DIS-113, DIS-114) moves the viewer and travellers to their passport city.
 * Explore decks (DIS-130..132) are the deck with a theme filter; Top Picks
 * (DIS-120..126) run daily on the `discovery` lane of `@jobs`,
 * and blur locked tiles with the likes-you blur (its own instance here).
 */
@Module({
  imports: [ProfilesModule, PhotosModule, S3Module, SubscriptionsModule, PassportModule],
  providers: [
    DiscoveryService,
    DiscoveryResolver,
    DiscoveryExclusions,
    IncognitoDiscoveryProvider,
    BoostService,
    TopPicksService,
    LikesBlurService,
  ],
  exports: [DiscoveryService, DiscoveryExclusions, TopPicksService],
})
export class DiscoveryModule {}
