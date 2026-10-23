import { Command } from 'ioredis';
import RedisMock from 'ioredis-mock';
import type { RedisService } from '@core/redis/redis.service';

type ReplyTransformer = (result: unknown, context?: unknown) => unknown;

// ioredis 6 reply transformers (zrange WITHSCORES, hrandfield, xread, ...) read a
// `{ protocol, replyMapping }` context that ioredis-mock 8 (built for ioredis 5) never passes.
// The mock answers in RESP2 shape, so the RESP2 legacy context keeps its replies unchanged.
const LEGACY_REPLY_CONTEXT = { protocol: 2, replyMapping: 'legacy' };
const replyTransformers = (
  Command as unknown as { _transformer: { reply: Record<string, ReplyTransformer> } }
)._transformer.reply;
for (const [name, transform] of Object.entries(replyTransformers)) {
  if (transform.length >= 2) {
    replyTransformers[name] = (result, context = LEGACY_REPLY_CONTEXT) => transform(result, context);
  }
}

let fakeSeq = 0;

/** In-memory ioredis (get/set/incr/expire/ttl/eval with Lua, ...). Every call returns a fresh, empty store. */
export function createRedisClientFake() {
  // ioredis-mock shares one keyspace per host:port (and per `data` option); a unique host gives every fake its own store.
  const client = new RedisMock({ host: `fake-${++fakeSeq}` });
  return client;
}

/**
 * `RedisService` over the in-memory client. Methods are the real ones, so lock and JSON
 * helpers behave as in production; `getClient()` returns the fake client.
 */
export function createRedisServiceFake(): RedisService {
  const client = createRedisClientFake();
  const { RedisService: Real } = jest.requireActual('@core/redis/redis.service');
  const service = new Real({ get: () => undefined });
  (service as unknown as { client: unknown }).client = client;
  return service;
}
