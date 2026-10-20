import { AuthErrorCode, DAY_MS, MemberStatus } from '@repo/core';
import {
  buildUser,
  createConfigFake,
  createPrismaMock,
  createRedisServiceFake,
  TEST_NOW,
  useFixedClock,
  useRealClock,
  type PrismaMock,
} from '@test/index';
import type { RedisService } from '@core/redis/redis.service';
import { AuthError } from '../auth.errors';
import { SessionService } from './session.service';

const device = { deviceId: 'dev-1', platform: 'IOS', deviceName: 'iPhone', appVersion: '1.0.0' };
const meta = { ip: '1.1.1.1', userAgent: 'jest' };
const sha = (v: string) => require('crypto').createHash('sha256').update(v).digest('hex') as string;

describe('SessionService', () => {
  let prisma: PrismaMock;
  let redis: RedisService;
  let jwt: { sign: jest.Mock };
  let service: SessionService;

  const build = (cfg: Record<string, unknown> = {}) => {
    service = new SessionService(prisma, redis, jwt as never, createConfigFake(cfg));
  };

  beforeEach(async () => {
    useFixedClock();
    prisma = createPrismaMock();
    redis = createRedisServiceFake();
    jwt = { sign: jest.fn().mockReturnValue('access.jwt') };
    build();
  });
  afterEach(useRealClock);

  describe('create', () => {
    beforeEach(() => {
      prisma.session.findMany.mockResolvedValue([] as never);
      prisma.session.create.mockImplementation((async ({ data }: { data: Record<string, unknown> }) => ({
        id: 's-new',
        ...data,
      })) as never);
    });

    it('ACC-30: issues an access JWT carrying sub, sid and typ, and a refresh token stored only as a hash', async () => {
      const res = await service.create('u1', device, meta);
      expect(jwt.sign).toHaveBeenCalledWith({ sub: 'u1', sid: 's-new', typ: 'member' }, { expiresIn: 900 });
      expect(res.accessToken).toBe('access.jwt');
      expect(res.accessTokenExpiresAt).toEqual(new Date(TEST_NOW.getTime() + 900_000));
      const data = (prisma.session.create.mock.calls[0]![0] as { data: Record<string, unknown> }).data;
      expect(data.refreshTokenHash).toBe(sha(res.refreshToken));
      expect(data).not.toHaveProperty('refreshToken');
      expect(data.expiresAt).toEqual(new Date(TEST_NOW.getTime() + 30 * DAY_MS));
    });

    it("ACC-33: replaces the same device's previous session", async () => {
      prisma.session.findMany
        .mockResolvedValueOnce([{ id: 'old' }] as never)
        .mockResolvedValueOnce([] as never);
      await redis.getClient().set('auth-session:old', '1');
      await service.create('u1', device, meta);
      expect(prisma.session.deleteMany).toHaveBeenCalledWith({ where: { userId: 'u1', deviceId: 'dev-1' } });
      expect(await redis.getClient().get('auth-session:old')).toBeNull();
    });

    it('ACC-34: over the session cap, the least recently used sessions are revoked', async () => {
      build({ 'memberAuth.maxSessions': 2 });
      prisma.session.findMany
        .mockResolvedValueOnce([] as never)
        .mockResolvedValueOnce([{ id: 'a' }, { id: 'b' }] as never);
      await service.create('u1', device, meta);
      expect(prisma.session.updateMany).toHaveBeenCalledWith({
        where: { id: { in: ['a'] } },
        data: { revokedAt: TEST_NOW },
      });
    });
  });

  describe('refresh', () => {
    const live = (o = {}) => ({
      id: 's1',
      userId: 'u1',
      deviceId: 'dev-1',
      refreshTokenHash: sha('tok'),
      previousRefreshTokenHash: null,
      revokedAt: null,
      expiresAt: new Date(TEST_NOW.getTime() + DAY_MS),
      user: buildUser({ id: 'u1' }),
      ...o,
    });
    const codeOf = async (p: Promise<unknown>) => ((await p.catch((e) => e)) as AuthError).code;

    it('ACC-31: rotates the token, keeps the old hash as previous, returns the user', async () => {
      prisma.session.findFirst.mockResolvedValue(live() as never);
      prisma.session.updateMany.mockResolvedValue({ count: 1 });
      const res = await service.refresh('tok', 'dev-1', meta);
      expect(res.refreshToken).not.toBe('tok');
      const call = prisma.session.updateMany.mock.calls[0]![0] as { data: Record<string, unknown> };
      expect(call.data).toMatchObject({
        previousRefreshTokenHash: sha('tok'),
        refreshTokenHash: sha(res.refreshToken),
      });
      expect(res.sessionId).toBe('s1');
    });

    it('ACC-32: presenting an already rotated token revokes the session', async () => {
      prisma.session.findFirst.mockResolvedValue(
        live({ refreshTokenHash: sha('newer'), previousRefreshTokenHash: sha('tok') }) as never,
      );
      expect(await codeOf(service.refresh('tok', 'dev-1', meta))).toBe(AuthErrorCode.SESSION_REVOKED);
      expect(prisma.session.updateMany).toHaveBeenCalledWith({
        where: { id: 's1', revokedAt: null },
        data: { revokedAt: TEST_NOW },
      });
    });

    it('ACC-31: an unknown token is SESSION_REVOKED', async () => {
      prisma.session.findFirst.mockResolvedValue(null);
      expect(await codeOf(service.refresh('x', 'dev-1', meta))).toBe(AuthErrorCode.SESSION_REVOKED);
    });

    it.each([
      ['revoked', { revokedAt: TEST_NOW }],
      ['expired', { expiresAt: new Date(TEST_NOW.getTime() - 1) }],
      ['from another device', { deviceId: 'other' }],
    ])('ACC-31: a session %s is SESSION_REVOKED', async (_n, o) => {
      prisma.session.findFirst.mockResolvedValue(live(o) as never);
      expect(await codeOf(service.refresh('tok', 'dev-1', meta))).toBe(AuthErrorCode.SESSION_REVOKED);
    });

    it('refuses a banned member', async () => {
      prisma.session.findFirst.mockResolvedValue(
        live({ user: buildUser({ status: MemberStatus.BANNED }) }) as never,
      );
      expect(await codeOf(service.refresh('tok', 'dev-1', meta))).toBe(AuthErrorCode.ACCOUNT_BANNED);
    });

    it('ACC-32: losing a concurrent rotation is SESSION_REVOKED', async () => {
      prisma.session.findFirst.mockResolvedValue(live() as never);
      prisma.session.updateMany.mockResolvedValue({ count: 0 });
      expect(await codeOf(service.refresh('tok', 'dev-1', meta))).toBe(AuthErrorCode.SESSION_REVOKED);
    });
  });

  describe('isActive', () => {
    it('ACC-36: asks the database once, then answers from the Redis cache', async () => {
      prisma.session.findFirst.mockResolvedValue({ id: 's1' } as never);
      expect(await service.isActive('s1')).toBe(true);
      expect(await service.isActive('s1')).toBe(true);
      expect(prisma.session.findFirst).toHaveBeenCalledTimes(1);
    });

    it('ACC-36: a revoked or expired session is not active and is not cached', async () => {
      prisma.session.findFirst.mockResolvedValue(null);
      expect(await service.isActive('s1')).toBe(false);
      expect(await redis.getClient().get('auth-session:s1')).toBeNull();
    });

    it('falls back to the database when Redis is down', async () => {
      jest.spyOn(redis, 'getClient').mockImplementation(() => {
        throw new Error('down');
      });
      prisma.session.findFirst.mockResolvedValue({ id: 's1' } as never);
      await expect(service.isActive('s1')).resolves.toBe(true);
    });
  });

  describe('revocation', () => {
    it('ACC-37: revoke marks the session and drops its cache entry', async () => {
      await redis.getClient().set('auth-session:s1', '1');
      await service.revoke('s1');
      expect(prisma.session.updateMany).toHaveBeenCalledWith({
        where: { id: 's1', revokedAt: null },
        data: { revokedAt: TEST_NOW },
      });
      expect(await redis.getClient().get('auth-session:s1')).toBeNull();
    });

    it("revokeOwn only touches the caller's sessions and reports whether one changed", async () => {
      prisma.session.updateMany.mockResolvedValueOnce({ count: 1 }).mockResolvedValueOnce({ count: 0 });
      await expect(service.revokeOwn('u1', 's1')).resolves.toBe(true);
      await expect(service.revokeOwn('u1', 's2')).resolves.toBe(false);
      expect(prisma.session.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 's1', userId: 'u1', revokedAt: null } }),
      );
    });

    it('ACC-38: revokeAllForUser revokes every live session and clears their caches', async () => {
      prisma.session.findMany.mockResolvedValue([{ id: 'a' }, { id: 'b' }] as never);
      await redis.getClient().set('auth-session:a', '1');
      await redis.getClient().set('auth-session:b', '1');
      await service.revokeAllForUser('u1');
      expect(prisma.session.updateMany).toHaveBeenCalledWith({
        where: { userId: 'u1', revokedAt: null },
        data: { revokedAt: TEST_NOW },
      });
      expect(await redis.getClient().mget('auth-session:a', 'auth-session:b')).toEqual([null, null]);
    });

    it('listActive returns live sessions, newest use first', async () => {
      prisma.session.findMany.mockResolvedValue([] as never);
      await service.listActive('u1');
      expect(prisma.session.findMany).toHaveBeenCalledWith({
        where: { userId: 'u1', revokedAt: null, expiresAt: { gt: TEST_NOW } },
        orderBy: { lastUsedAt: 'desc' },
      });
    });
  });
});
