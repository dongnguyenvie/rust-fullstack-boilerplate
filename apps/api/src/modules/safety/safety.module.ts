import { Global, Module } from '@nestjs/common';
import { S3Module } from '@core/s3/s3.module';
import { DiscoveryModule } from '@modules/discovery';
import { MatchesModule } from '@modules/matches';
import { BLOCK_CHECKER, ProfilesModule } from '@modules/profiles';
import { SafetyBlockChecker } from './safety-block.checker';
import { SafetyDiscoveryProvider } from './providers/safety-discovery.provider';
import { SafetyResolver } from './safety.resolver';
import { SafetyService } from './safety.service';
import { ReportEvidenceService } from './services/report-evidence.service';
import { ContactBlocksService } from './services/contact-blocks.service';
import { SafetyFlagsService } from './services/safety-flags.service';
import { SafetySwipeGuard } from './services/safety-swipe.guard';
import { SWIPE_GUARD } from '@modules/swipes';

/** Layer in the import order: this module imports only lower numbers (ENG-471). */
export const MODULE_LAYER = 90;

/**
 * Block, report with evidence, past contacts, auto-hide and the automatic flags
 * (safety.md). Binds profiles' `BLOCK_CHECKER` to `SafetyBlockChecker` and swipes'
 * `SWIPE_GUARD` to `SafetySwipeGuard`, and is global so those lower modules get them
 * without importing this one (ENG-473).
 */
@Global()
@Module({
  imports: [DiscoveryModule, MatchesModule, ProfilesModule, S3Module],
  providers: [
    SafetyService,
    SafetyResolver,
    SafetyBlockChecker,
    { provide: BLOCK_CHECKER, useExisting: SafetyBlockChecker },
    { provide: SWIPE_GUARD, useClass: SafetySwipeGuard },
    SafetyDiscoveryProvider,
    SafetyFlagsService,
    ReportEvidenceService,
    ContactBlocksService,
  ],
  exports: [SafetyService, SafetyFlagsService, BLOCK_CHECKER, SWIPE_GUARD],
})
export class SafetyModule {}
