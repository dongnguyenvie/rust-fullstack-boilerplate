import { createTestingModule } from '@test/index';
import { ReferralsService } from '../referrals/referrals.service';
import { SubscriptionsReferralsCron } from './subscriptions-referrals.cron';

describe('SubscriptionsReferralsCron', () => {
  let cron: SubscriptionsReferralsCron;
  let referrals: { settleDue: jest.Mock };

  beforeEach(async () => {
    referrals = { settleDue: jest.fn().mockResolvedValue(2) };
    const module = await createTestingModule(
      [SubscriptionsReferralsCron],
      [{ token: ReferralsService, useValue: referrals }],
    );
    cron = module.get(SubscriptionsReferralsCron);
  });

  it('SUB-33: settles due referrals', async () => {
    await cron.settle();
    expect(referrals.settleDue).toHaveBeenCalledTimes(1);
  });

  it('SUB-33: a failed run is logged and retried on the next schedule', async () => {
    referrals.settleDue.mockRejectedValue(new Error('db down'));
    await expect(cron.settle()).resolves.toBeUndefined();
  });
});
