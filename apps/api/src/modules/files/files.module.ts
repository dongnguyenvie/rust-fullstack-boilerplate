import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { S3Module } from '@core/s3/s3.module';
import { FilesService } from './files.service';
import { FilesResolver } from './files.resolver';
import { FilesCleanupCron } from './jobs/files-cleanup.cron';
@Module({
  imports: [S3Module, ScheduleModule.forRoot()],
  providers: [FilesService, FilesResolver, FilesCleanupCron],
  exports: [FilesService, S3Module],
})
export class FilesModule {}
