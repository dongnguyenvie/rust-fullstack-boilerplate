import { Module } from '@nestjs/common';
import { S3Module } from '@core/s3/s3.module';
import { DiscoveryModule } from '@modules/discovery/discovery.module';
import { MatchesModule } from '@modules/matches/matches.module';
import { ProfilesModule } from '@modules/profiles/profiles.module';
import { SafetyBlockChecker } from './safety-block.checker';
import { SafetyDiscoveryProvider } from './providers/safety-discovery.provider';
import { SafetyResolver } from './safety.resolver';
import { SafetyService } from './safety.service';
import { ReportEvidenceService } from './services/report-evidence.service';
import { ContactBlocksService } from './services/contact-blocks.service';
import { SafetyFlagsService } from './services/safety-flags.service';
import { SafetyCron } from './jobs/safety.cron';

/**
 * Block, report with evidence, past contacts, auto-hide and the automatic flags
 * (safety.md). Profiles binds `BLOCK_CHECKER` to `SafetyBlockChecker` and swipes
 * binds `SWIPE_GUARD` to `SafetySwipeGuard` with `useClass` (both need only
 * global providers), so nothing imports this module back.
 */
@Module({
  imports: [DiscoveryModule, MatchesModule, ProfilesModule, S3Module],
  providers: [
    SafetyService,
    SafetyResolver,
    SafetyBlockChecker,
    SafetyDiscoveryProvider,
    SafetyFlagsService,
    SafetyCron,
    ReportEvidenceService,
    ContactBlocksService,
  ],
  exports: [SafetyService, SafetyFlagsService],
})
export class SafetyModule {}
