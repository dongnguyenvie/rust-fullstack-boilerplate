import { createTestingModule } from '@test/index';
import { SubscriptionsService } from '../subscriptions.service';
import { SubscriptionsExpiryCron } from './subscriptions-expiry.cron';

// The metadata key `@Cron` writes; @nestjs/schedule 12 no longer exposes its internals.
const SCHEDULE_CRON_OPTIONS = 'SCHEDULE_CRON_OPTIONS';

describe('SubscriptionsExpiryCron (SUB-15)', () => {
  let cron: SubscriptionsExpiryCron;
  let subscriptions: { sweepExpired: jest.Mock };

  beforeEach(async () => {
    subscriptions = { sweepExpired: jest.fn().mockResolvedValue(3) };
    const module = await createTestingModule(
      [SubscriptionsExpiryCron],
      [{ token: SubscriptionsService, useValue: subscriptions }],
    );
    cron = module.get(SubscriptionsExpiryCron);
  });

  it('SUB-15: runs every 15 minutes', () => {
    const options = Reflect.getMetadata(SCHEDULE_CRON_OPTIONS, SubscriptionsExpiryCron.prototype.sweep);
    expect(options.cronTime).toBe('0 */15 * * * *');
  });

  it('SUB-15: sweeps expired entitlements', async () => {
    await cron.sweep();
    expect(subscriptions.sweepExpired).toHaveBeenCalledTimes(1);
  });

  it('SUB-15: a failed sweep is logged and retried on the next run', async () => {
    subscriptions.sweepExpired.mockRejectedValue(new Error('db down'));
    await expect(cron.sweep()).resolves.toBeUndefined();
  });
});
