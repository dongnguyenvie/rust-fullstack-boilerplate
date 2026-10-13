import { Injectable } from '@nestjs/common';
import { SubscriptionErrorCode } from '@repo/core';
import { RateLimiterService } from '@core/rate-limit/rate-limiter.service';
import { CODE_ATTEMPTS } from '../subscriptions.constants';
import { SubscriptionError } from '../subscriptions.errors';

/** SUB-29: failed promo / invite code attempts are counted per member so codes cannot be guessed. */
@Injectable()
export class CodeAttemptsService {
  constructor(private readonly limiter: RateLimiterService) {}

  /** Runs `attempt`; a refusal counts against the member's hourly allowance. */
  async guard<T>(userId: string, attempt: () => Promise<T>): Promise<T> {
    const key = CODE_ATTEMPTS.key(userId);
    if ((await this.limiter.used(key)) >= CODE_ATTEMPTS.limit) {
      const retryAfterSeconds = await this.limiter.retryAfter(key, CODE_ATTEMPTS.ttlS);
      throw new SubscriptionError(SubscriptionErrorCode.TOO_MANY_ATTEMPTS, { retryAfterSeconds });
    }
    try {
      return await attempt();
    } catch (error) {
      if (error instanceof SubscriptionError) await this.limiter.hit(key, CODE_ATTEMPTS.ttlS);
      throw error;
    }
  }
}
