import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { createHash, randomBytes } from 'crypto';
import { AuthErrorCode, DAY_MS } from '@repo/core';
import { PrismaService } from '@core/prisma/prisma.service';
import { RedisService } from '@core/redis/redis.service';
import { AuthError } from '../auth.errors';
import { assertSignInAllowed } from '../utils/account-status';

/** How long a "this session is live" answer is trusted; revocation deletes the entry at once. */
const ACTIVE_CACHE_TTL_S = 60;
const activeKey = (sessionId: string) => `auth-session:${sessionId}`;

export interface DeviceInfo {
  deviceId: string;
  platform: string;
  deviceName?: string | null;
  appVersion?: string | null;
}

export interface ClientMeta {
  ip: string | null;
  userAgent: string | null;
}

export interface MemberTokenClaims {
  sub: string;
  sid: string;
  typ: 'member';
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/** Device sessions: access JWT, rotating refresh token, revocation (ACC-30 to ACC-39). */
@Injectable()
export class SessionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  /** Starts a session for the device, replacing the device's previous one (ACC-33, ACC-34). */
  async create(userId: string, device: DeviceInfo, meta: ClientMeta) {
    const now = new Date();
    const maxSessions = this.config.get<number>('memberAuth.maxSessions') ?? 10;
    const refreshToken = this.newRefreshToken();

    const { session, dropped } = await this.prisma.$transaction(async (tx) => {
      const replaced = await tx.session.findMany({
        where: { userId, deviceId: device.deviceId },
        select: { id: true },
      });
      await tx.session.deleteMany({ where: { userId, deviceId: device.deviceId } });

      const active = await tx.session.findMany({
        where: { userId, revokedAt: null, expiresAt: { gt: now } },
        orderBy: { lastUsedAt: 'asc' },
        select: { id: true },
      });
      const overflow = active.slice(0, Math.max(0, active.length - (maxSessions - 1))).map((s) => s.id);
      if (overflow.length) {
        await tx.session.updateMany({ where: { id: { in: overflow } }, data: { revokedAt: now } });
      }

      const created = await tx.session.create({
        data: {
          userId,
          deviceId: device.deviceId,
          deviceName: device.deviceName ?? null,
          platform: device.platform,
          appVersion: device.appVersion ?? null,
          refreshTokenHash: hashToken(refreshToken),
          expiresAt: this.refreshExpiry(now),
          lastUsedAt: now,
          ip: meta.ip,
          userAgent: meta.userAgent,
        },
      });
      return { session: created, dropped: [...replaced.map((s) => s.id), ...overflow] };
    });

    await this.forget(dropped);
    return { sessionId: session.id, refreshToken, ...this.signAccess(userId, session.id) };
  }

  /** Rotates the refresh token. Presenting a rotated token revokes the session (ACC-32). */
  async refresh(refreshToken: string, deviceId: string, meta: ClientMeta) {
    const hash = hashToken(refreshToken);
    const session = await this.prisma.session.findFirst({
      where: { OR: [{ refreshTokenHash: hash }, { previousRefreshTokenHash: hash }] },
      include: { user: true },
    });
    if (!session) throw new AuthError(AuthErrorCode.SESSION_REVOKED);

    if (session.refreshTokenHash !== hash) {
      await this.revoke(session.id);
      throw new AuthError(AuthErrorCode.SESSION_REVOKED);
    }
    const now = new Date();
    if (session.revokedAt || session.expiresAt <= now || session.deviceId !== deviceId) {
      throw new AuthError(AuthErrorCode.SESSION_REVOKED);
    }
    assertSignInAllowed(session.user, now);

    const next = this.newRefreshToken();
    const rotated = await this.prisma.session.updateMany({
      where: { id: session.id, refreshTokenHash: hash, revokedAt: null },
      data: {
        previousRefreshTokenHash: hash,
        refreshTokenHash: hashToken(next),
        expiresAt: this.refreshExpiry(now),
        lastUsedAt: now,
        ip: meta.ip,
        userAgent: meta.userAgent,
      },
    });
    // A concurrent refresh with the same token won the rotation.
    if (rotated.count !== 1) throw new AuthError(AuthErrorCode.SESSION_REVOKED);

    return {
      user: session.user,
      sessionId: session.id,
      refreshToken: next,
      ...this.signAccess(session.userId, session.id),
    };
  }

  /** Whether the `sid` of an access token is still live (ACC-36). Redis-cached, database as fallback. */
  async isActive(sessionId: string): Promise<boolean> {
    try {
      if ((await this.redis.getClient().get(activeKey(sessionId))) === '1') return true;
    } catch {
      // Redis down: the database answers.
    }
    const live = await this.prisma.session.findFirst({
      where: { id: sessionId, revokedAt: null, expiresAt: { gt: new Date() } },
      select: { id: true },
    });
    if (!live) return false;
    try {
      await this.redis.getClient().set(activeKey(sessionId), '1', 'EX', ACTIVE_CACHE_TTL_S);
    } catch {
      // Not cached; the next request asks the database again.
    }
    return true;
  }

  async revoke(sessionId: string): Promise<void> {
    await this.prisma.session.updateMany({
      where: { id: sessionId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await this.forget([sessionId]);
  }

  /** Revokes one of the user's own sessions. False when it is not theirs or already revoked. */
  async revokeOwn(userId: string, sessionId: string): Promise<boolean> {
    const { count } = await this.prisma.session.updateMany({
      where: { id: sessionId, userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await this.forget([sessionId]);
    return count > 0;
  }

  /** Used by sign-out everywhere and by suspension / ban / deletion (ACC-38, ACC-39). */
  async revokeAllForUser(userId: string, tx: Pick<PrismaService, 'session'> = this.prisma): Promise<void> {
    const live = await tx.session.findMany({ where: { userId, revokedAt: null }, select: { id: true } });
    await tx.session.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
    await this.forget(live.map((s) => s.id));
  }

  listActive(userId: string) {
    return this.prisma.session.findMany({
      where: { userId, revokedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { lastUsedAt: 'desc' },
    });
  }

  private signAccess(userId: string, sessionId: string) {
    const ttl = this.config.get<number>('memberAuth.accessTtlS') ?? 900;
    const claims: MemberTokenClaims = { sub: userId, sid: sessionId, typ: 'member' };
    return {
      accessToken: this.jwt.sign(claims, { expiresIn: ttl }),
      accessTokenExpiresAt: new Date(Date.now() + ttl * 1000),
    };
  }

  private newRefreshToken(): string {
    return randomBytes(32).toString('base64url');
  }

  private refreshExpiry(from: Date): Date {
    const days = this.config.get<number>('memberAuth.refreshTtlDays') ?? 30;
    return new Date(from.getTime() + days * DAY_MS);
  }

  private async forget(sessionIds: string[]): Promise<void> {
    if (!sessionIds.length) return;
    try {
      await this.redis.getClient().del(...sessionIds.map(activeKey));
    } catch {
      // Entries expire within ACTIVE_CACHE_TTL_S anyway.
    }
  }
}
