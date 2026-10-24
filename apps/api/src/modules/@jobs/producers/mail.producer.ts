import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import type { Queue } from 'bullmq';
import { QUEUES, type MailJob } from '../contracts';

/** ENG-484: producer of the `mail` lane. Throws if Redis rejects the job, so callers know the mail was not queued. */
@Injectable()
export class MailProducer {
  constructor(@InjectQueue(QUEUES.mail.name) private readonly queue: Queue<MailJob>) {}

  async enqueueSend(mail: MailJob, highPriority = false): Promise<void> {
    await this.queue.add(QUEUES.mail.jobs.send, mail, { priority: highPriority ? 1 : undefined });
  }
}
