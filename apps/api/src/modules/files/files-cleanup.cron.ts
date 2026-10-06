import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { FilesService } from './files.service';
@Injectable()
export class FilesCleanupCron {
  private readonly logger = new Logger(FilesCleanupCron.name);
  constructor(private readonly files: FilesService) {}
  @Cron(CronExpression.EVERY_HOUR, { waitForCompletion: true })
  async cleanup() {
    try {
      await this.files.cleanupOrphans();
    } catch (error) {
      this.logger.error('File cleanup failed; will retry on the next run.', (error as Error).stack);
    }
  }
}
