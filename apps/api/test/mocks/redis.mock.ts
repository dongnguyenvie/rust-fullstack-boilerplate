import RedisMock from 'ioredis-mock';
import type { RedisService } from '@core/redis/redis.service';

/** In-memory ioredis (get/set/incr/expire/ttl/eval with Lua, ...). Every call returns a fresh, empty store. */
export function createRedisClientFake() {
  const client = new RedisMock();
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
