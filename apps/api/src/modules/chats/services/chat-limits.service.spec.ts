import { EventEmitter2 } from '@nestjs/event-emitter';
import { ChatErrorCode, MessageKind } from '@repo/core';
import { createEventsSpy, createRedisServiceFake, createTestingModule } from '@test/index';
import { RateLimiterService } from '@core/rate-limit/rate-limiter.service';
import { RedisService } from '@core/redis/redis.service';
import { CHAT_EVENTS } from '../chats.events';
import { ChatError } from '../chats.errors';
import { ChatLimitsService } from './chat-limits.service';

const ME = 'user-1';

async function refusal(promise: Promise<unknown>) {
  const error = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(ChatError);
  expect((error as ChatError).code).toBe(ChatErrorCode.RATE_LIMITED);
  return (error as ChatError).getResponse() as { retryAfterSeconds: number };
}

async function times(n: number, fn: (i: number) => Promise<unknown>) {
  for (let i = 0; i < n; i++) await fn(i);
}

describe('ChatLimitsService', () => {
  let service: ChatLimitsService;
  let redis: RedisService;
  let events: ReturnType<typeof createEventsSpy>;

  beforeEach(async () => {
    redis = createRedisServiceFake();
    // ioredis-mock instances share one store per host:port; start each test empty.
    await redis.getClient().flushall();
    events = createEventsSpy();
    const module = await createTestingModule(
      [ChatLimitsService, RateLimiterService],
      [
        { token: RedisService, useValue: redis },
        { token: EventEmitter2, useValue: events },
      ],
    );
    service = module.get(ChatLimitsService);
  });

  describe('messages (CHA-30, CHA-31, CHA-84)', () => {
    it('CHA-30: allows 20 messages a minute in one conversation and refuses the 21st with retryAfterSeconds', async () => {
      await times(20, () => service.consumeMessage(ME, 'c1', MessageKind.TEXT));
      const { retryAfterSeconds } = await refusal(service.consumeMessage(ME, 'c1', MessageKind.TEXT));
      expect(retryAfterSeconds).toBeGreaterThan(0);
      expect(retryAfterSeconds).toBeLessThanOrEqual(60);
    });

    it('CHA-30: refuses the 31st message in a minute across conversations', async () => {
      await times(30, (i) => service.consumeMessage(ME, `c${i % 3}`, MessageKind.TEXT));
      await refusal(service.consumeMessage(ME, 'c9', MessageKind.TEXT));
    });

    it('CHA-30: refuses the 1001st message in a day', async () => {
      await redis.getClient().set(`chats:rl:day:${ME}`, '1000', 'EX', 3600);
      const { retryAfterSeconds } = await refusal(service.consumeMessage(ME, 'c1', MessageKind.TEXT));
      expect(retryAfterSeconds).toBe(3600);
    });

    it('CHA-30: counts each member separately', async () => {
      await times(20, () => service.consumeMessage(ME, 'c1', MessageKind.TEXT));
      await expect(service.consumeMessage('user-2', 'c1', MessageKind.TEXT)).resolves.toBeUndefined();
    });

    it('CHA-31: refuses the 11th photo in an hour', async () => {
      await times(10, (i) => service.consumeMessage(ME, `c${i}`, MessageKind.PHOTO));
      const { retryAfterSeconds } = await refusal(service.consumeMessage(ME, 'c10', MessageKind.PHOTO));
      expect(retryAfterSeconds).toBeGreaterThan(60);
      // A text still goes through: the photo window is its own.
      await expect(service.consumeMessage(ME, 'c11', MessageKind.TEXT)).resolves.toBeUndefined();
    });

    it('CHA-84: refuses the 11th voice note in an hour', async () => {
      await times(10, (i) => service.consumeMessage(ME, `c${i}`, MessageKind.VOICE));
      await refusal(service.consumeMessage(ME, 'c10', MessageKind.VOICE));
    });

    it('falls back to the full window when the TTL cannot be read', async () => {
      await times(20, () => service.consumeMessage(ME, 'c1', MessageKind.TEXT));
      jest.spyOn(redis.getClient(), 'ttl').mockRejectedValue(new Error('down'));
      expect((await refusal(service.consumeMessage(ME, 'c1', MessageKind.TEXT))).retryAfterSeconds).toBe(60);
    });
  });

  describe('spam (CHA-32)', () => {
    it('allows the same text in 5 conversations, flags the member at the fifth and refuses the sixth', async () => {
      await times(4, (i) => service.checkSpam(ME, `c${i}`, 'Hey there'));
      expect(events.named(CHAT_EVENTS.spamSuspected)).toHaveLength(0);
      await service.checkSpam(ME, 'c4', 'Hey there');
      expect(events.named(CHAT_EVENTS.spamSuspected).map((e) => e.payload)).toEqual([
        { userId: ME, conversationId: 'c4' },
      ]);
      const { retryAfterSeconds } = await refusal(service.checkSpam(ME, 'c5', 'Hey there'));
      expect(retryAfterSeconds).toBeLessThanOrEqual(600);
    });

    it('is case-insensitive', async () => {
      await times(5, (i) => service.checkSpam(ME, `c${i}`, i % 2 ? 'HEY' : 'hey'));
      await refusal(service.checkSpam(ME, 'c5', 'Hey'));
    });

    it('a conversation already counted can keep receiving the text', async () => {
      await times(5, (i) => service.checkSpam(ME, `c${i}`, 'hey'));
      await expect(service.checkSpam(ME, 'c0', 'hey')).resolves.toBeUndefined();
    });

    it('different texts and different members are counted separately', async () => {
      await times(5, (i) => service.checkSpam(ME, `c${i}`, 'hey'));
      await expect(service.checkSpam(ME, 'c5', 'hello')).resolves.toBeUndefined();
      await expect(service.checkSpam('user-2', 'c5', 'hey')).resolves.toBeUndefined();
    });

    it('fails open when Redis is down', async () => {
      jest.spyOn(redis.getClient(), 'eval').mockRejectedValue(new Error('down'));
      await expect(service.checkSpam(ME, 'c1', 'hey')).resolves.toBeUndefined();
    });
  });

  it('CHA-72: refuses the 61st GIF search in a minute', async () => {
    await times(60, () => service.consumeGifSearch(ME));
    await refusal(service.consumeGifSearch(ME));
  });

  describe('call starts (CHA-109)', () => {
    it('refuses the 6th start in one conversation within an hour', async () => {
      await times(5, () => service.consumeCallStart(ME, 'c1'));
      await refusal(service.consumeCallStart(ME, 'c1'));
    });

    it('refuses the 11th start across conversations within an hour', async () => {
      await times(10, (i) => service.consumeCallStart(ME, `c${i}`));
      await refusal(service.consumeCallStart(ME, 'c10'));
    });
  });
});
