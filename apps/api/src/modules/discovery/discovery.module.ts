import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { S3Module } from '@core/s3/s3.module';
import { QUEUE_NAMES } from '@queue/core';
import { DiscoveryProcessor } from '@queue/discovery/discovery.processor';
import { LikesBlurService } from '@modules/matches/services/likes-blur.service';
import { PhotosModule } from '@modules/photos/photos.module';
import { ProfilesModule } from '@modules/profiles/profiles.module';
import { SubscriptionsModule } from '@modules/subscriptions/subscriptions.module';
import { PassportModule } from '@modules/users/passport/passport.module';
import { BoostService } from './services/boost.service';
import { DiscoveryExclusions } from './providers/discovery-exclusion.provider';
import { DiscoveryResolver } from './discovery.resolver';
import { DiscoveryService } from './discovery.service';
import { IncognitoDiscoveryProvider } from './providers/incognito-discovery.provider';
import { TopPicksService } from './services/top-picks.service';

/**
 * The card deck. Swipes, matches and safety register a `DiscoveryExclusionProvider`
 * on `DiscoveryExclusions`; until then nobody is excluded. Incognito (DIS-91) is
 * registered here, gated by `ENTITLEMENT_SERVICE`, and so are Boosts
 * (DIS-100..105), whose allowance is the plan's `BOOSTS` quota. Passport
 * (DIS-113, DIS-114) moves the viewer and travellers to their passport city.
 * Explore decks (DIS-130..132) are the deck with a theme filter; Top Picks
 * (DIS-120..126) run daily on the `discovery` queue, worker in `@queue/discovery`,
 * and blur locked tiles with the likes-you blur (its own instance here).
 */
@Module({
  imports: [
    BullModule.registerQueue({ name: QUEUE_NAMES.discovery }),
    ProfilesModule,
    PhotosModule,
    S3Module,
    SubscriptionsModule,
    PassportModule,
  ],
  providers: [
    DiscoveryService,
    DiscoveryResolver,
    DiscoveryExclusions,
    IncognitoDiscoveryProvider,
    BoostService,
    TopPicksService,
    LikesBlurService,
    DiscoveryProcessor,
  ],
  exports: [DiscoveryService, DiscoveryExclusions],
})
export class DiscoveryModule {}
