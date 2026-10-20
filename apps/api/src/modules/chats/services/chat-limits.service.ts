import { createHash } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ChatErrorCode, MessageKind } from '@repo/core';
import { RateLimiterService } from '@core/rate-limit/rate-limiter.service';
import { RedisService } from '@core/redis/redis.service';
import { CHAT_LIMITS } from '../chats.constants';
import { CHAT_EVENTS, type SpamSuspectedEvent } from '../chats.events';
import { CALL_LIMITS } from '../calls.constants';
import { ChatError } from '../chats.errors';

const MINUTE_S = 60;
const HOUR_S = 60 * 60;
const DAY_S = 24 * HOUR_S;

/**
 * Same text to N different conversations in the window (CHA-32). KEYS[1] set;
 * ARGV now, windowMs, conversationId, limit. Returns the distinct count after
 * adding, or -1 when the conversation would be one too many.
 */
const SPAM_WINDOW = `
local now = tonumber(ARGV[1])
redis.call('ZREMRANGEBYSCORE', KEYS[1], '-inf', now - tonumber(ARGV[2]))
if not redis.call('ZSCORE', KEYS[1], ARGV[3]) and redis.call('ZCARD', KEYS[1]) >= tonumber(ARGV[4]) then
  return -1
end
redis.call('ZADD', KEYS[1], now, ARGV[3])
redis.call('PEXPIRE', KEYS[1], ARGV[2])
return redis.call('ZCARD', KEYS[1])`;

/**
 * Message rate limits (CHA-30..32) on the `@core` fixed-window limiter.
 * Throws `RATE_LIMITED` with `retryAfterSeconds`. Fails open with Redis down,
 * like the limiter itself.
 */
@Injectable()
export class ChatLimitsService {
  private readonly logger = new Logger(ChatLimitsService.name);

  constructor(
    private readonly limiter: RateLimiterService,
    private readonly redis: RedisService,
    private readonly events: EventEmitter2,
  ) {}

  /** CHA-30, CHA-31, CHA-84: one message from `userId` into `conversationId`. */
  async consumeMessage(userId: string, conversationId: string, kind: MessageKind): Promise<void> {
    const windows: [string, number, number][] = [
      [`chats:rl:min:${userId}`, CHAT_LIMITS.perMinute, MINUTE_S],
      [`chats:rl:conv:${userId}:${conversationId}`, CHAT_LIMITS.perConversationPerMinute, MINUTE_S],
      [`chats:rl:day:${userId}`, CHAT_LIMITS.perDay, DAY_S],
    ];
    if (kind === MessageKind.PHOTO)
      windows.push([`chats:rl:photo:${userId}`, CHAT_LIMITS.photosPerHour, HOUR_S]);
    if (kind === MessageKind.VOICE)
      windows.push([`chats:rl:voice:${userId}`, CHAT_LIMITS.voicePerHour, HOUR_S]);
    for (const [key, limit, windowS] of windows) {
      if (!(await this.limiter.consume(key, limit, windowS))) await this.refuse(key, windowS);
    }
  }

  /** CHA-72: GIF searches per member per minute. */
  async consumeGifSearch(userId: string): Promise<void> {
    const key = `chats:rl:gif:${userId}`;
    if (!(await this.limiter.consume(key, CHAT_LIMITS.gifSearchesPerMinute, MINUTE_S)))
      await this.refuse(key, MINUTE_S);
  }

  /** CHA-109: call starts per member per hour and per conversation per hour. */
  async consumeCallStart(userId: string, conversationId: string): Promise<void> {
    const windows: [string, number][] = [
      [`chats:rl:call:${userId}`, CALL_LIMITS.startsPerHour],
      [`chats:rl:call:${userId}:${conversationId}`, CALL_LIMITS.startsPerConversationPerHour],
    ];
    for (const [key, limit] of windows) {
      if (!(await this.limiter.consume(key, limit, HOUR_S))) await this.refuse(key, HOUR_S);
    }
  }

  /** CHA-32: refuses the sixth conversation and flags the member once the fifth is reached. */
  async checkSpam(userId: string, conversationId: string, text: string): Promise<void> {
    const digest = createHash('sha1').update(text.toLowerCase()).digest('hex');
    const key = `chats:spam:${userId}:${digest}`;
    let count: number;
    try {
      count = Number(
        await this.redis
          .getClient()
          .eval(
            SPAM_WINDOW,
            1,
            key,
            Date.now(),
            CHAT_LIMITS.spamWindowS * 1000,
            conversationId,
            CHAT_LIMITS.spamConversations,
          ),
      );
    } catch (error) {
      this.logger.warn(`Spam check unavailable (${String(error)}), failing open`);
      return;
    }
    if (count === CHAT_LIMITS.spamConversations) {
      const event: SpamSuspectedEvent = { userId, conversationId };
      this.events.emit(CHAT_EVENTS.spamSuspected, event);
    }
    if (count < 0) await this.refuse(key, CHAT_LIMITS.spamWindowS);
  }

  private async refuse(key: string, windowS: number): Promise<never> {
    let retryAfterSeconds = windowS;
    try {
      const ttl = await this.redis.getClient().ttl(key);
      if (ttl > 0) retryAfterSeconds = ttl;
    } catch {
      // Keep the full window.
    }
    throw new ChatError(ChatErrorCode.RATE_LIMITED, { retryAfterSeconds });
  }
}
