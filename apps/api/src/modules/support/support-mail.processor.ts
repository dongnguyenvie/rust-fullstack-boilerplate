import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import type { Job } from 'bullmq';
import { renderEmail } from '@repo/email';
import { QUEUE_NAMES } from '@queue/core';
import type { SupportMailJob } from './support-mail.types';

/**
 * Renders a support mail and hands it to the transport. There is no SMTP
 * transport in the API yet (`@core/email` only logs OTP codes), so delivery is
 * logged; swap `deliver` for the real sender when one exists. Throwing makes
 * BullMQ retry with the queue's backoff.
 */
@Processor(QUEUE_NAMES.support)
export class SupportMailProcessor extends WorkerHost {
  private readonly logger = new Logger(SupportMailProcessor.name);

  async process(job: Job<SupportMailJob>): Promise<void> {
    const { template, to, props } = job.data;
    const mail = await renderEmail(template, props as never);
    await this.deliver(to, mail.subject, mail.text);
  }

  private async deliver(to: string, subject: string, text: string): Promise<void> {
    this.logger.log(`\n[Support mail stub]\nTo:      ${to}\nSubject: ${subject}\n${text}`);
  }
}
