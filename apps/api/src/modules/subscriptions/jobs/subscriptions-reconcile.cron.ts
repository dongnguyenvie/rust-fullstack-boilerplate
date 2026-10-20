import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { CRON_OPTIONS } from '@queue/core';
import { SubscriptionsReconcileService } from '../services/subscriptions-reconcile.service';

/** SUB-14: every 6 hours, every active subscription is re-read from App Store and Google Play. */
@Injectable()
export class SubscriptionsReconcileCron {
  private readonly logger = new Logger(SubscriptionsReconcileCron.name);

  constructor(private readonly reconcile: SubscriptionsReconcileService) {}

  @Cron(CronExpression.EVERY_6_HOURS, CRON_OPTIONS)
  async run() {
    try {
      await this.reconcile.reconcileAll();
    } catch (error) {
      this.logger.error(
        'Subscription reconciliation failed; will retry on the next run.',
        (error as Error).stack,
      );
    }
  }
}
