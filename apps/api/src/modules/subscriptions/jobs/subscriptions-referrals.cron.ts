import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { CRON_OPTIONS } from '@queue/core';
import { ReferralsService } from '../referrals/referrals.service';
import { REFERRAL_SCHEDULE } from '../subscriptions.constants';

/** SUB-33: settles invites whose invitee has stayed active long enough, hourly. */
@Injectable()
export class SubscriptionsReferralsCron {
  private readonly logger = new Logger(SubscriptionsReferralsCron.name);

  constructor(private readonly referrals: ReferralsService) {}

  @Cron(REFERRAL_SCHEDULE, CRON_OPTIONS)
  async settle() {
    try {
      await this.referrals.settleDue();
    } catch (error) {
      this.logger.error('Referral settlement failed; will retry on the next run.', (error as Error).stack);
    }
  }
}
