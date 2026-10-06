import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { DataExportService } from '../services/data-export.service';

/** ACC-144: deletes export files past their 7 days. */
@Injectable()
export class DataExportCron {
  private readonly logger = new Logger(DataExportCron.name);

  constructor(private readonly exports: DataExportService) {}

  @Cron(CronExpression.EVERY_HOUR, { waitForCompletion: true })
  async expire() {
    try {
      await this.exports.expireDue();
    } catch (error) {
      this.logger.error(`Data export expiry failed; will retry on the next run: ${(error as Error).message}`, (error as Error).stack);
    }
  }
}
