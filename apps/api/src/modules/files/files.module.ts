import { Module } from '@nestjs/common';
import { S3Module } from '@core/s3/s3.module';
import { FilesService } from './files.service';
import { FilesResolver } from './files.resolver';

/** Layer in the import order: this module imports only lower numbers (ENG-471). */
export const MODULE_LAYER = 10;

@Module({
  imports: [S3Module],
  providers: [FilesService, FilesResolver],
  exports: [FilesService, S3Module],
})
export class FilesModule {}
