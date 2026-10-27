import { Module } from '@nestjs/common';
import { FilesModule } from '@modules/files';
import { PhotosService } from './photos.service';
import { PhotosResolver } from './photos.resolver';
import { ProfileVideosResolver } from './photos-videos.resolver';
import { ProfileVideosService } from './services/profile-videos.service';

/** Layer in the import order: this module imports only lower numbers (ENG-471). */
export const MODULE_LAYER = 20;

@Module({
  imports: [FilesModule],
  providers: [PhotosService, PhotosResolver, ProfileVideosService, ProfileVideosResolver],
  exports: [PhotosService, ProfileVideosService],
})
export class PhotosModule {}
