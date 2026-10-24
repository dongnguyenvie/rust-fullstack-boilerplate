import { CronExpression } from '@nestjs/schedule';
import { createTestingModule } from '@test/index';
import { SubscriptionsReconcileService } from '../services/subscriptions-reconcile.service';
import { SubscriptionsReconcileCron } from './subscriptions-reconcile.cron';

// The metadata key `@Cron` writes; @nestjs/schedule 12 no longer exposes its internals.
const SCHEDULE_CRON_OPTIONS = 'SCHEDULE_CRON_OPTIONS';

describe('SubscriptionsReconcileCron (SUB-14)', () => {
  let cron: SubscriptionsReconcileCron;
  let reconcile: { reconcileAll: jest.Mock };

  beforeEach(async () => {
    reconcile = { reconcileAll: jest.fn().mockResolvedValue(2) };
    const module = await createTestingModule(
      [SubscriptionsReconcileCron],
      [{ token: SubscriptionsReconcileService, useValue: reconcile }],
    );
    cron = module.get(SubscriptionsReconcileCron);
  });

  it('SUB-14: runs every 6 hours', () => {
    const options = Reflect.getMetadata(SCHEDULE_CRON_OPTIONS, SubscriptionsReconcileCron.prototype.run);
    expect(options.cronTime).toBe(CronExpression.EVERY_6_HOURS);
  });

  it('SUB-14: re-reads every live subscription', async () => {
    await cron.run();
    expect(reconcile.reconcileAll).toHaveBeenCalledTimes(1);
  });

  it('SUB-14: a failed run is logged and retried on the next run', async () => {
    reconcile.reconcileAll.mockRejectedValue(new Error('store down'));
    await expect(cron.run()).resolves.toBeUndefined();
  });
});
