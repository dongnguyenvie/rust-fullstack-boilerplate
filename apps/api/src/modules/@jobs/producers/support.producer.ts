import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import type { Queue } from 'bullmq';
import { QUEUES, type SupportJob, type SupportMailJob } from '../contracts';

/** ENG-484: producer of the `support` lane. */
@Injectable()
export class SupportProducer {
  constructor(@InjectQueue(QUEUES.support.name) private readonly queue: Queue<SupportJob>) {}

  async enqueueEmails(mails: SupportMailJob[]): Promise<void> {
    await this.queue.addBulk(mails.map((data) => ({ name: QUEUES.support.jobs.sendEmail, data })));
  }
}
