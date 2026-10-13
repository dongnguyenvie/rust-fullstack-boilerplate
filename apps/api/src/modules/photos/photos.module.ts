import { Module } from '@nestjs/common';
import { FilesModule } from '@modules/files/files.module';
import { PhotosService } from './photos.service';
import { PhotosResolver } from './photos.resolver';
import { ProfileVideosResolver } from './photos-videos.resolver';
import { ProfileVideosService } from './services/profile-videos.service';

@Module({
  imports: [FilesModule],
  providers: [PhotosService, PhotosResolver, ProfileVideosService, ProfileVideosResolver],
  exports: [PhotosService, ProfileVideosService],
})
export class PhotosModule {}
