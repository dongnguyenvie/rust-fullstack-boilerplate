import { createRedisClientFake, createRedisServiceFake } from '@test/index';

describe('redis test fakes', () => {
  it('give every client its own store', async () => {
    const a = createRedisClientFake();
    const b = createRedisClientFake();
    await a.set('k', '1');
    expect(await b.get('k')).toBeNull();
  });

  it('give every service its own store', async () => {
    const a = createRedisServiceFake();
    const b = createRedisServiceFake();
    await a.getClient().set('k', '1');
    expect(await b.getClient().get('k')).toBeNull();
    expect(await a.getClient().get('k')).toBe('1');
  });
});
