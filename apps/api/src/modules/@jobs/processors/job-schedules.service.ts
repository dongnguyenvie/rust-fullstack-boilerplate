import { getQueueToken } from '@nestjs/bullmq';
import { Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import type { Queue } from 'bullmq';
import { CRON_TIME_ZONE, SCHEDULES } from '../contracts';

/**
 * ENG-486: registers every `SCHEDULES` entry at boot and removes the schedulers of a lane that are
 * no longer listed, so a removed or renamed schedule stops firing. A BullMQ scheduler fires once per
 * tick across all instances, so no lock is needed. A Redis outage must not stop the process from starting.
 */
@Injectable()
export class JobSchedulesService implements OnModuleInit {
  private readonly logger = new Logger(JobSchedulesService.name);

  constructor(private readonly moduleRef: ModuleRef) {}

  async onModuleInit(): Promise<void> {
    for (const s of SCHEDULES) {
      try {
        await this.queue(s.queue).upsertJobScheduler(
          s.schedulerId,
          { pattern: s.pattern, tz: s.tz ?? CRON_TIME_ZONE },
          { name: s.job, data: s.data ?? {} },
        );
      } catch (error) {
        this.logger.warn(`Could not schedule ${s.schedulerId}: ${(error as Error)?.message ?? error}`);
      }
    }
    for (const lane of new Set(SCHEDULES.map((s) => s.queue))) {
      try {
        const queue = this.queue(lane);
        const listed = new Set(SCHEDULES.filter((s) => s.queue === lane).map((s) => s.schedulerId));
        for (const scheduler of await queue.getJobSchedulers()) {
          if (listed.has(scheduler.key)) continue;
          await queue.removeJobScheduler(scheduler.key);
          this.logger.log(`Removed stale scheduler ${scheduler.key} on ${lane}`);
        }
      } catch (error) {
        this.logger.warn(`Could not prune the schedulers of ${lane}: ${(error as Error)?.message ?? error}`);
      }
    }
  }

  private queue(name: string): Queue {
    return this.moduleRef.get<Queue>(getQueueToken(name), { strict: false });
  }
}
