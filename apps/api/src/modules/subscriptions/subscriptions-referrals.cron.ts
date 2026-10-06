import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { ReferralsService } from './referrals/referrals.service';

/** SUB-33: settles invites whose invitee has stayed active long enough, hourly. */
@Injectable()
export class SubscriptionsReferralsCron {
  private readonly logger = new Logger(SubscriptionsReferralsCron.name);

  constructor(private readonly referrals: ReferralsService) {}

  @Cron('0 5 * * * *', { waitForCompletion: true })
  async settle() {
    try {
      await this.referrals.settleDue();
    } catch (error) {
      this.logger.error('Referral settlement failed; will retry on the next run.', (error as Error).stack);
    }
  }
}
