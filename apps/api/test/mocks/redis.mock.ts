import RedisMock from 'ioredis-mock';
import type { RedisService } from '@core/redis/redis.service';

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
