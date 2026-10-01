import { Module } from '@nestjs/common';
import { FilesModule } from '../files/files.module';
import { PhotosService } from './photos.service';
import { PhotosResolver } from './photos.resolver';
import { ProfileVideosResolver } from './profile-videos.resolver';
import { ProfileVideosService } from './profile-videos.service';

@Module({
  imports: [FilesModule],
  providers: [PhotosService, PhotosResolver, ProfileVideosService, ProfileVideosResolver],
  exports: [PhotosService, ProfileVideosService],
})
export class PhotosModule {}
