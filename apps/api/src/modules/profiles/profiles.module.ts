import { Module } from '@nestjs/common';
import { PhotosModule } from '../photos/photos.module';
import { SafetyBlockChecker } from '../safety/safety-block-checker';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';
import { BLOCK_CHECKER } from './block-checker';
import { ProfilesResolver } from './profiles.resolver';
import { ProfilesService } from './profiles.service';

/**
 * Profile fields, discovery settings, pause and the public profile view.
 * `BLOCK_CHECKER` is the safety module's `SafetyBlockChecker` (Prisma only, so no module import).
 * `ENTITLEMENT_SERVICE` (subscriptions) gates hide age / distance (DIS-85..87).
 */
@Module({
  imports: [PhotosModule, SubscriptionsModule],
  providers: [ProfilesService, ProfilesResolver, { provide: BLOCK_CHECKER, useClass: SafetyBlockChecker }],
  exports: [ProfilesService, BLOCK_CHECKER],
})
export class ProfilesModule {}
