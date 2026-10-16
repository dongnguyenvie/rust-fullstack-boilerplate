import type { ConfigService } from '@nestjs/config';

/** `ConfigService` fake over a dotted-key map: `createConfigFake({ 'redis.host': 'x' })`. Unknown keys give the default or `undefined`. */
export function createConfigFake(values: Record<string, unknown> = {}) {
  const get = jest.fn((key: string, fallback?: unknown) => (key in values ? values[key] : fallback));
  const getOrThrow = jest.fn((key: string) => {
    if (!(key in values)) throw new Error(`Config key ${key} is not set`);
    return values[key];
  });
  return { get, getOrThrow } as unknown as ConfigService;
}
