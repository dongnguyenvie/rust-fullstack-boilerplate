import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { UserFlagType } from '@repo/core';
import { PrismaService } from '@core/prisma/prisma.service';
import { RateLimiterService } from '@core/rate-limit/rate-limiter.service';
import { RedisService } from '@core/redis/redis.service';
import type { SwipeGuard } from '@modules/swipes/swipe.guard';
import { RATE_LIMITS, SAFETY_RULES } from '../safety.constants';
import { SAFETY_EVENTS, type CapReachedEvent, type SwipeCheckpointEvent } from '../safety.events';

const MINUTE_S = 60;
const HOUR_S = 60 * MINUTE_S;
const DAY_S = 24 * HOUR_S;

/**
 * The real `SWIPE_GUARD`. Fixed windows on the `@core` limiter: 60 per minute
 * and 1,000 per day for everyone (SAF-24), 20 per hour while a `LIKE_EVERYONE`
 * flag is open (SAF-27). Every 50th swipe asks the safety service to re-check
 * the like ratio (SAF-26). Needs only global providers, so swipes binds it with
 * `useClass` without importing the safety module. Fails open with Redis down.
 */
@Injectable()
export class SafetySwipeGuard implements SwipeGuard {
  private readonly logger = new Logger(SafetySwipeGuard.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly limiter: RateLimiterService,
    private readonly redis: RedisService,
    private readonly events: EventEmitter2,
  ) {}

  async consume(userId: string, now = new Date()): Promise<Date | null> {
    const throttled = await this.prisma.userFlag.findFirst({
      where: { userId, type: UserFlagType.LIKE_EVERYONE, resolvedAt: null },
      select: { id: true },
    });
    const windows: [string, number, number][] = [
      [`safety:rl:swipe:min:${userId}`, RATE_LIMITS.swipes.perMinute, MINUTE_S],
      [`safety:rl:swipe:day:${userId}`, RATE_LIMITS.swipes.perDay, DAY_S],
    ];
    if (throttled)
      windows.push([`safety:rl:swipe:throttle:${userId}`, RATE_LIMITS.throttledSwipesPerHour, HOUR_S]);
    for (const [key, limit, windowS] of windows) {
      if (!(await this.limiter.consume(key, limit, windowS))) {
        if (windowS === DAY_S) {
          const event: CapReachedEvent = { userId, cap: 'swipes.perDay' };
          this.events.emit(SAFETY_EVENTS.capReached, event);
        }
        return new Date(now.getTime() + (await this.ttl(key, windowS)) * 1000);
      }
    }
    await this.countForCheckpoint(userId);
    return null;
  }

  private async countForCheckpoint(userId: string): Promise<void> {
    try {
      const n = await this.redis.getClient().incr(`safety:swipes:n:${userId}`);
      if (n % SAFETY_RULES.likeRatioCheckEvery === 0) {
        const event: SwipeCheckpointEvent = { userId };
        this.events.emit(SAFETY_EVENTS.swipeCheckpoint, event);
      }
    } catch (error) {
      this.logger.warn(`Swipe checkpoint counter unavailable (${String(error)})`);
    }
  }

  private async ttl(key: string, windowS: number): Promise<number> {
    try {
      const ttl = await this.redis.getClient().ttl(key);
      return ttl > 0 ? ttl : windowS;
    } catch {
      return windowS;
    }
  }
}
