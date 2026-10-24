import { Injectable, Logger } from '@nestjs/common';
import type { Job } from 'bullmq';
import { MailDeliveryService } from '@core/email/mail-delivery.service';
import type { SupportMailJob } from '../../contracts';
import type { JobHandler } from '../job-handler';

/** `support.send-email`: renders a support mail and sends it through the shared `MailSender`. */
@Injectable()
export class SupportSendEmailHandler implements JobHandler<SupportMailJob> {
  private readonly logger = new Logger(SupportSendEmailHandler.name);

  constructor(private readonly delivery: MailDeliveryService) {}

  async handle(job: Job<SupportMailJob>): Promise<void> {
    const messageId = await this.delivery.deliver(job.data);
    this.logger.log(`${job.data.template} delivered id=${messageId}`);
  }
}
