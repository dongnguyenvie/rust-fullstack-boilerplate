import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { SubscriptionsReconcileService } from './subscriptions-reconcile.service';

/** SUB-14: every 6 hours, every active subscription is re-read from App Store and Google Play. */
@Injectable()
export class SubscriptionsReconcileCron {
  private readonly logger = new Logger(SubscriptionsReconcileCron.name);

  constructor(private readonly reconcile: SubscriptionsReconcileService) {}

  @Cron('0 0 */6 * * *', { waitForCompletion: true })
  async run() {
    try {
      await this.reconcile.reconcileAll();
    } catch (error) {
      this.logger.error('Subscription reconciliation failed; will retry on the next run.', (error as Error).stack);
    }
  }
}
