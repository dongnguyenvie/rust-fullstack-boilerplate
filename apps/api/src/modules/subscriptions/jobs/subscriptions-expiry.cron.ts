import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { CRON_OPTIONS } from '@queue/core';
import { SubscriptionsService } from '../subscriptions.service';
import { EXPIRY_SWEEP_SCHEDULE } from '../subscriptions.constants';

/** SUB-15: ends entitlements past their end every 15 minutes. Reads already ignore them; this updates status and emits the events. */
@Injectable()
export class SubscriptionsExpiryCron {
  private readonly logger = new Logger(SubscriptionsExpiryCron.name);

  constructor(private readonly subscriptions: SubscriptionsService) {}

  @Cron(EXPIRY_SWEEP_SCHEDULE, CRON_OPTIONS)
  async sweep() {
    try {
      await this.subscriptions.sweepExpired();
    } catch (error) {
      this.logger.error(
        'Subscription expiry sweep failed; will retry on the next run.',
        (error as Error).stack,
      );
    }
  }
}
