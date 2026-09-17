import { Module } from '@nestjs/common';
import { PhotosModule } from '../photos/photos.module';
import { BLOCK_CHECKER, NoBlockChecker } from './block-checker';
import { ProfilesResolver } from './profiles.resolver';
import { ProfilesService } from './profiles.service';

/**
 * Profile fields, discovery settings, pause and the public profile view.
 * `BLOCK_CHECKER` defaults to nobody blocked; the safety module rebinds it.
 */
@Module({
  imports: [PhotosModule],
  providers: [ProfilesService, ProfilesResolver, { provide: BLOCK_CHECKER, useClass: NoBlockChecker }],
  exports: [ProfilesService, BLOCK_CHECKER],
})
export class ProfilesModule {}
