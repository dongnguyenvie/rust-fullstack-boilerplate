import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';

/**
 * Short on purpose: it bounds how long a change made outside the app (a direct DB edit disabling a
 * user) keeps working. Changes made through the app invalidate the entry immediately.
 */
const CACHE_TTL_SECONDS = 30;
/** Outlives every entry it guards; a missing counter simply reads as generation 0. */
const GENERATION_TTL_SECONDS = 24 * 60 * 60;
/**
 * Authentication must not wait on a stalled Redis (an offline queue holds commands until the
 * client reconnects): past this, a read is a miss and a write is skipped — the database answers.
 */
const REDIS_TIMEOUT_MS = 200;
const GENERATION_KEY = (userId: string) => `auth-user-gen:${userId}`;
const CACHE_KEY = (userId: string, generation: string) => `auth-user:${userId}:${generation}`;

/** What `JwtStrategy` needs about the caller on every protected request. */
export interface CachedAuthUser {
  email: string;
  privileges: number[];
  roleIds: string[];
}

/**
 * The live authority of a signed-in user (S09-12: never the token's sign-in snapshot), cached so a
 * protected request is not one `users` + `user_roles` read each. Only an active, non-deleted user is
 * cached; a refusal is never cached. Fails open to the database on any Redis error or stall.
 *
 * Entries are keyed by a per-user generation that `invalidate` bumps. A `load` that read the user
 * before a role change committed can therefore only write under the generation it started with,
 * which no later `load` reads — a slow request can never re-cache revoked authority.
 *
 * Every write path that changes what this returns must call `invalidate`: role assignment and
 * removal (`RoleService`) and the privileges update (`AuthService`). The app has no user
 * disable/delete mutation today; a DB-side change is picked up within `CACHE_TTL_SECONDS`.
 */
@Injectable()
export class UserAuthCacheService {
  private readonly logger = new Logger(UserAuthCacheService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  /** The caller's current email, privileges and role ids, or null when the user is inactive or deleted. */
  async load(userId: string): Promise<CachedAuthUser | null> {
    // Read before the database: the entry is written under this generation only.
    const generation = await this.redisCall('read', userId, async () => (await this.redis.get(GENERATION_KEY(userId))) ?? '0');
    if (generation !== undefined) {
      const cached = await this.redisCall('read', userId, () => this.redis.getJson<CachedAuthUser>(CACHE_KEY(userId, generation)));
      if (cached) return cached;
    }

    const user = await this.prisma.user.findFirst({
      where: { id: userId, isActive: true, deletedAt: null },
      select: { email: true, privileges: true, userRoles: { select: { roleId: true } } },
    });
    if (!user) return null;

    const value: CachedAuthUser = {
      email: user.email,
      privileges: user.privileges,
      roleIds: user.userRoles.map((userRole) => userRole.roleId),
    };
    if (generation !== undefined) {
      await this.redisCall('write', userId, () =>
        this.redis.setJson(CACHE_KEY(userId, generation), value, CACHE_TTL_SECONDS),
      );
    }
    return value;
  }

  /** Call after changing a user's roles, privileges or active state. */
  async invalidate(userId: string): Promise<void> {
    await this.redisCall('invalidation', userId, async () => {
      const client = this.redis.getClient();
      await client.multi().incr(GENERATION_KEY(userId)).expire(GENERATION_KEY(userId), GENERATION_TTL_SECONDS).exec();
    });
  }

  /** Runs one Redis step with a deadline; any error or stall is logged and answers `undefined`. */
  private async redisCall<T>(step: string, userId: string, call: () => Promise<T>): Promise<T | undefined> {
    let timer: NodeJS.Timeout | undefined;
    try {
      return await Promise.race([
        call(),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error(`timed out after ${REDIS_TIMEOUT_MS} ms`)), REDIS_TIMEOUT_MS);
        }),
      ]);
    } catch (err) {
      this.logger.warn(`Auth user cache ${step} failed for ${userId}: ${(err as Error)?.message}`);
      return undefined;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }
}
