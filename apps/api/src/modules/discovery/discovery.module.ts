import { Module } from '@nestjs/common';
import { ProfilesModule } from '../profiles/profiles.module';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';
import { DiscoveryExclusions } from './discovery-exclusion.provider';
import { DiscoveryResolver } from './discovery.resolver';
import { DiscoveryService } from './discovery.service';
import { IncognitoDiscoveryProvider } from './incognito-discovery.provider';

/**
 * The card deck. Swipes, matches and safety register a `DiscoveryExclusionProvider`
 * on `DiscoveryExclusions`; until then nobody is excluded. Incognito (DIS-91) is
 * registered here, gated by `ENTITLEMENT_SERVICE`.
 */
@Module({
  imports: [ProfilesModule, SubscriptionsModule],
  providers: [DiscoveryService, DiscoveryResolver, DiscoveryExclusions, IncognitoDiscoveryProvider],
  exports: [DiscoveryService, DiscoveryExclusions],
})
export class DiscoveryModule {}
