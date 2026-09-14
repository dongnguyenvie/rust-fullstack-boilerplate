import { Module } from '@nestjs/common';
import { FilesModule } from '../files/files.module';
import { PhotosService } from './photos.service';
import { PhotosResolver } from './photos.resolver';

@Module({
  imports: [FilesModule],
  providers: [PhotosService, PhotosResolver],
  exports: [PhotosService],
})
export class PhotosModule {}
