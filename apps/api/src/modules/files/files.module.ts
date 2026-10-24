import { Module } from '@nestjs/common';
import { S3Module } from '@core/s3/s3.module';
import { FilesService } from './files.service';
import { FilesResolver } from './files.resolver';
@Module({
  imports: [S3Module],
  providers: [FilesService, FilesResolver],
  exports: [FilesService, S3Module],
})
export class FilesModule {}
