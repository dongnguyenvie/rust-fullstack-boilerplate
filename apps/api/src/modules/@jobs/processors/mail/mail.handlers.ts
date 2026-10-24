import { Injectable, Logger } from '@nestjs/common';
import type { Job } from 'bullmq';
import { MailDeliveryService } from '@core/email/mail-delivery.service';
import type { MailJob } from '../../contracts';
import type { JobHandler } from '../job-handler';

/** `mail.send`: renders and sends one mail. */
@Injectable()
export class MailSendHandler implements JobHandler<MailJob> {
  private readonly logger = new Logger(MailSendHandler.name);

  constructor(private readonly delivery: MailDeliveryService) {}

  async handle(job: Job<MailJob>): Promise<void> {
    const messageId = await this.delivery.deliver(job.data);
    this.logger.log(`${job.data.template} delivered id=${messageId}`);
  }
}
