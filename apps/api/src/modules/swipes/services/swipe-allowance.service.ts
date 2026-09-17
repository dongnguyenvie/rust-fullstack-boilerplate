import { Injectable } from '@nestjs/common';
import { addCalendarDays, dayjs, SWIPE_LIMITS, todayInTimeZone } from '@repo/core';
import { RedisService } from '@core/redis/redis.service';

const HOUR_MS = 60 * 60 * 1000;
const LIKE_WINDOW_MS = SWIPE_LIMITS.likeWindowHours * HOUR_MS;
const SENDS_WINDOW_MS = SWIPE_LIMITS.antiBotWindowHours * HOUR_MS;
const DAY_KEY_TTL_S = 48 * 60 * 60;

/**
 * Rolling window on a sorted set (member = target id, score = ms). Drops
 * entries older than the window, then either refuses with the oldest score or
 * adds the member. `limit < 0` records without limiting.
 * KEYS[1] set; ARGV now, windowMs, limit, member, ttlS. Returns -1 when added.
 */
const RESERVE_WINDOW = `
local now = tonumber(ARGV[1])
redis.call('ZREMRANGEBYSCORE', KEYS[1], '-inf', now - tonumber(ARGV[2]))
local limit = tonumber(ARGV[3])
if limit >= 0 and redis.call('ZCARD', KEYS[1]) >= limit and not redis.call('ZSCORE', KEYS[1], ARGV[4]) then
  local oldest = redis.call('ZRANGE', KEYS[1], 0, 0, 'WITHSCORES')
  return tonumber(oldest[2])
end
redis.call('ZADD', KEYS[1], now, ARGV[4])
redis.call('PEXPIRE', KEYS[1], ARGV[5])
return -1`;

/** Day counter. KEYS[1] counter; ARGV limit, ttlS. Returns the new count, or -1 when the limit is used up. */
const RESERVE_COUNTER = `
local used = tonumber(redis.call('GET', KEYS[1]) or '0')
if used >= tonumber(ARGV[1]) then return -1 end
used = redis.call('INCR', KEYS[1])
redis.call('EXPIRE', KEYS[1], ARGV[2])
return used`;

const REFUND_COUNTER = `
local used = tonumber(redis.call('GET', KEYS[1]) or '0')
if used > 0 then return redis.call('DECR', KEYS[1]) end
return 0`;

export interface WindowState {
  used: number;
  /** When the oldest entry leaves the window; null when the window is empty. */
  oldestExpiresAt: Date | null;
}

/**
 * Like and super-like allowances in Redis (DIS-30..41). Every like is
 * recorded whatever the plan, so a lapsed subscription falls back to the free
 * window with the last 12 h already counted (subscriptions.md "When an
 * entitlement ends"). Reservations are made before the swipe is stored and
 * refunded when the insert fails or the swipe is rewound.
 */
@Injectable()
export class SwipeAllowanceService {
  constructor(private readonly redis: RedisService) {}

  /** DIS-31: reserves one like; returns `resetsAt` when `limit` (null = unlimited) is used up. */
  async reserveLike(userId: string, targetId: string, limit: number | null, now = new Date()): Promise<Date | null> {
    return this.reserveWindow(likesKey(userId), targetId, LIKE_WINDOW_MS, limit, now);
  }

  /** DIS-33: anti-bot cap on likes + super likes for every tier. */
  async reserveSend(userId: string, targetId: string, now = new Date()): Promise<Date | null> {
    return this.reserveWindow(sendsKey(userId), targetId, SENDS_WINDOW_MS, SWIPE_LIMITS.antiBotSendsPerDay, now);
  }

  /** DIS-40..41: reserves one super like for the member's local day; false when the day's allowance is used. */
  async reserveSuperLike(userId: string, timeZone: string, limit: number, now = new Date()): Promise<boolean> {
    const used = await this.redis.getClient().eval(RESERVE_COUNTER, 1, superKey(userId, localDay(timeZone, now)), limit, DAY_KEY_TTL_S);
    return Number(used) >= 0;
  }

  refundLike(userId: string, targetId: string): Promise<unknown> {
    return this.redis.getClient().zrem(likesKey(userId), targetId);
  }

  refundSend(userId: string, targetId: string): Promise<unknown> {
    return this.redis.getClient().zrem(sendsKey(userId), targetId);
  }

  /** DIS-54: gives one super like back for the current local day. */
  refundSuperLike(userId: string, timeZone: string, now = new Date()): Promise<unknown> {
    return this.redis.getClient().eval(REFUND_COUNTER, 1, superKey(userId, localDay(timeZone, now)));
  }

  async likeWindow(userId: string, now = new Date()): Promise<WindowState> {
    const key = likesKey(userId);
    const res = await this.redis
      .getClient()
      .multi()
      .zremrangebyscore(key, '-inf', now.getTime() - LIKE_WINDOW_MS)
      .zcard(key)
      .zrange(key, 0, 0, 'WITHSCORES')
      .exec();
    const used = Number(res?.[1]?.[1] ?? 0);
    const oldest = (res?.[2]?.[1] as string[] | undefined)?.[1];
    return { used, oldestExpiresAt: oldest ? new Date(Number(oldest) + LIKE_WINDOW_MS) : null };
  }

  async superLikesUsed(userId: string, timeZone: string, now = new Date()): Promise<number> {
    return Number((await this.redis.get(superKey(userId, localDay(timeZone, now)))) ?? 0);
  }

  /** DIS-41: the next 00:00 in the member's time zone. */
  nextLocalMidnight(timeZone: string, now = new Date()): Date {
    const zone = safeZone(timeZone);
    return dayjs.tz(`${addCalendarDays(todayInTimeZone(zone, now), 1)}T00:00:00`, zone).toDate();
  }

  private async reserveWindow(key: string, member: string, windowMs: number, limit: number | null, now: Date) {
    const ttl = windowMs + HOUR_MS;
    const res = Number(await this.redis.getClient().eval(RESERVE_WINDOW, 1, key, now.getTime(), windowMs, limit ?? -1, member, ttl));
    return res < 0 ? null : new Date(res + windowMs);
  }
}

const likesKey = (userId: string) => `swipes:likes:${userId}`;
const sendsKey = (userId: string) => `swipes:sends:${userId}`;
const superKey = (userId: string, day: string) => `swipes:super:${userId}:${day}`;

function localDay(timeZone: string, now: Date): string {
  return todayInTimeZone(safeZone(timeZone), now);
}

/** A stored zone the runtime does not know falls back to UTC rather than failing the swipe. */
function safeZone(timeZone: string): string {
  try {
    Intl.DateTimeFormat(undefined, { timeZone });
    return timeZone;
  } catch {
    return 'UTC';
  }
}
