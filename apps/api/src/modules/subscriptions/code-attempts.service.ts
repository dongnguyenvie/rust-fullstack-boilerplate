import { Injectable } from '@nestjs/common';
import { SubscriptionErrorCode } from '@repo/core';
import { RedisService } from '@core/redis/redis.service';
import { CODE_ATTEMPTS } from './subscriptions.constants';
import { SubscriptionError } from './subscriptions.errors';

/** SUB-29: failed promo / invite code attempts are counted per member so codes cannot be guessed. */
@Injectable()
export class CodeAttemptsService {
  constructor(private readonly redis: RedisService) {}

  /** Runs `attempt`; a refusal counts against the member's hourly allowance. */
  async guard<T>(userId: string, attempt: () => Promise<T>): Promise<T> {
    const client = this.redis.getClient();
    const key = CODE_ATTEMPTS.key(userId);
    const used = Number((await client.get(key)) ?? 0);
    if (used >= CODE_ATTEMPTS.limit) throw new SubscriptionError(SubscriptionErrorCode.TOO_MANY_ATTEMPTS);
    try {
      return await attempt();
    } catch (error) {
      if (error instanceof SubscriptionError) {
        const count = await client.incr(key);
        if (count === 1) await client.expire(key, CODE_ATTEMPTS.ttlS);
      }
      throw error;
    }
  }
}
