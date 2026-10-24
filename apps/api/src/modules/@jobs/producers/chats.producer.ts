import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import type { Queue } from 'bullmq';
import { jobId, QUEUES, type CallTimeoutJob, type ChatsJob } from '../contracts';
import { addUnique } from './enqueue';

const { jobs } = QUEUES.chats;

/** ENG-484: producer of the `chats` lane (CHA-110, CHA-113). */
@Injectable()
export class ChatsProducer {
  constructor(@InjectQueue(QUEUES.chats.name) private readonly queue: Queue<ChatsJob>) {}

  async scheduleCallTimeout(timeout: CallTimeoutJob, delay: number): Promise<void> {
    await addUnique(this.queue, jobs.callTimeout, timeout, {
      jobId: jobId(jobs.callTimeout, timeout.callId, timeout.kind),
      delay,
    });
  }
}
