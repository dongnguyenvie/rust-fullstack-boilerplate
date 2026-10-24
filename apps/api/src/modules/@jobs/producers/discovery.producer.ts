import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import type { Queue } from 'bullmq';
import { QUEUES, type DiscoveryJob } from '../contracts';

/** ENG-484: producer of the `discovery` lane (DIS-120). The daily run is a schedule (ENG-486). */
@Injectable()
export class DiscoveryProducer {
  constructor(@InjectQueue(QUEUES.discovery.name) private readonly queue: Queue<DiscoveryJob>) {}

  async enqueueTopPicksBatch(viewerIds: string[]): Promise<void> {
    await this.queue.add(QUEUES.discovery.jobs.topPicksBatch, { viewerIds });
  }
}
