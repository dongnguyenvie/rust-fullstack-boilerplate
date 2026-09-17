import { Module } from '@nestjs/common';
import { ProfilesModule } from '../profiles/profiles.module';
import { DiscoveryExclusions } from './discovery-exclusion.provider';
import { DiscoveryResolver } from './discovery.resolver';
import { DiscoveryService } from './discovery.service';

/**
 * The card deck. Swipes, matches and safety register a `DiscoveryExclusionProvider`
 * on `DiscoveryExclusions`; until then nobody is excluded.
 */
@Module({
  imports: [ProfilesModule],
  providers: [DiscoveryService, DiscoveryResolver, DiscoveryExclusions],
  exports: [DiscoveryService, DiscoveryExclusions],
})
export class DiscoveryModule {}
