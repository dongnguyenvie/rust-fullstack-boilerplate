import { createHash } from 'crypto';
import { createRedisServiceFake } from '@test/index';
import type { RedisService } from '@core/redis/redis.service';
import { RESTORE_TOKEN_TTL_S } from '../users.constants';
import { issueRestoreToken, redeemRestoreToken } from './restore-token';

const storedKey = (token: string) => `account-restore:${createHash('sha256').update(token).digest('hex')}`;

describe('restore-token', () => {
  let redis: RedisService;

  beforeEach(async () => {
    redis = createRedisServiceFake();
    // ioredis-mock instances share one store per host:port, so start each test empty.
    await redis.getClient().flushall();
  });

  describe('issueRestoreToken', () => {
    it('ACC-62: issues a random token stored only as a hash, valid 15 minutes', async () => {
      const token = await issueRestoreToken(redis, 'user-1');

      expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
      const client = redis.getClient();
      expect(await client.get(storedKey(token!))).toBe('user-1');
      expect(await client.get(`account-restore:${token}`)).toBeNull();
      expect(await client.ttl(storedKey(token!))).toBe(RESTORE_TOKEN_TTL_S);
    });

    it('ACC-62: each sign-in gets a different token', async () => {
      const a = await issueRestoreToken(redis, 'user-1');
      const b = await issueRestoreToken(redis, 'user-1');
      expect(a).not.toBe(b);
    });

    it('ACC-62: returns null when Redis is down instead of failing the sign-in', async () => {
      jest.spyOn(redis.getClient(), 'set').mockRejectedValueOnce(new Error('ECONNREFUSED'));
      await expect(issueRestoreToken(redis, 'user-1')).resolves.toBeNull();
    });
  });

  describe('redeemRestoreToken', () => {
    it('ACC-62: returns the user id once and burns the token', async () => {
      const token = (await issueRestoreToken(redis, 'user-1'))!;

      await expect(redeemRestoreToken(redis, token)).resolves.toBe('user-1');
      await expect(redeemRestoreToken(redis, token)).resolves.toBeNull();
    });

    it('ACC-62: an unknown token is null', async () => {
      await expect(redeemRestoreToken(redis, 'forged')).resolves.toBeNull();
    });
  });
});
