import { Injectable, Logger } from '@nestjs/common';
import { RedisService } from '@core/redis/redis.service';

/**
 * Fixed-window rate limiter on Redis INCR. Multi-node correct by construction
 * (an in-process Map counts per-instance, so N pods allow N x the limit).
 *
 * Fails OPEN when Redis is down — availability of sign-in beats throttling
 * strictness. RedisService itself already boots without a live connection.
 */
@Injectable()
export class RateLimiterService {
  private readonly logger = new Logger(RateLimiterService.name);

  constructor(private readonly redis: RedisService) {}

  /** true = allowed; false = over the limit for this window. */
  async consume(key: string, limit: number, windowS: number): Promise<boolean> {
    const count = await this.hit(key, windowS);
    return count === null || count <= limit;
  }

  /** Counts one hit on `key` (the window starts with the first) and returns the count; null with Redis down. */
  async hit(key: string, windowS: number): Promise<number | null> {
    try {
      const client = this.redis.getClient();
      const count = await client.incr(key);
      if (count === 1) {
        await client.expire(key, windowS);
      }
      return count;
    } catch (e) {
      this.logger.warn(`Rate limiter unavailable (${String(e)}) — failing open`);
      return null;
    }
  }

  /** Hits counted on `key` in the current window; 0 when none, or with Redis down. */
  async used(key: string): Promise<number> {
    try {
      return Number((await this.redis.getClient().get(key)) ?? 0);
    } catch {
      return 0;
    }
  }

  /** Seconds until the window of `key` resets; `windowS` when unknown (no TTL, or Redis down). */
  async retryAfter(key: string, windowS: number): Promise<number> {
    try {
      const ttl = await this.redis.getClient().ttl(key);
      return ttl > 0 ? ttl : windowS;
    } catch {
      return windowS;
    }
  }
}
