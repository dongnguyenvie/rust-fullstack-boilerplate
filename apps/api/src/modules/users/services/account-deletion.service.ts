import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Queue } from 'bullmq';
import { AuthProvider, MemberStatus, UserErrorCode, DAY_MS } from '@repo/core';
import { PrismaService } from '@core/prisma/prisma.service';
import { RedisService } from '@core/redis/redis.service';
import { jobId } from '@queue/core';
import { type RevokeAppleGrantJob, USERS_JOBS, USERS_QUEUE, type UsersJob } from '../jobs/users.jobs';
import { ConsentService } from '@modules/auth/services/consent.service';
import { ClientMeta, DeviceInfo, SessionService } from '@core/auth/session.service';
import { assertSignInAllowed, DELETION_GRACE_DAYS } from '@core/auth/account-status';
import { UserError } from '../users.errors';
import { USER_EVENTS, type UserLifecycleEvent } from '../users.events';
import { redeemRestoreToken } from '@modules/auth/services/restore-token';
import { UnderageBlockService } from './underage-block.service';

/** One job per (user, purge date): a re-scheduled purge never collides with the job that re-schedules it. */
const purgeJobId = (userId: string, at: Date) => jobId(USERS_JOBS.purgeAccount, userId, at.getTime());

/**
 * Delete and restore (ACC-60..64). Deletion is a status change; the data stays
 * for 30 days so the member can restore, then the delayed purge job removes it.
 * Other modules react to `user.deleted` (end matches, drop push tokens) and filter
 * on status, so the member disappears from decks, matches and chats at once.
 */
@Injectable()
export class AccountDeletionService {
  private readonly logger = new Logger(AccountDeletionService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly sessions: SessionService,
    private readonly consents: ConsentService,
    private readonly underage: UnderageBlockService,
    private readonly events: EventEmitter2,
    @InjectQueue(USERS_QUEUE) private readonly queue: Queue<UsersJob>,
  ) {}

  /** ACC-60: no OTP or password. Allowed for suspended and banned accounts too (ACC-64). */
  async deleteAccount(userId: string, reason?: string | null) {
    const now = new Date();
    const purgeAfter = new Date(now.getTime() + DELETION_GRACE_DAYS * DAY_MS);
    await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({ where: { id: userId }, select: { status: true } });
      if (!user || user.status === MemberStatus.DELETED) throw new UserError(UserErrorCode.NOT_FOUND);
      await tx.user.update({
        where: { id: userId },
        data: {
          status: MemberStatus.DELETED,
          deletedAt: now,
          purgeAfter,
          deletionReason: reason?.trim() || null,
          // Kept so a suspension or ban survives a restore attempt.
          statusBeforeDeletion: user.status,
        },
      });
      // ACC-39: sessions go in the same transaction as the status change.
      await this.sessions.revokeAllForUser(userId, tx);
    });
    await this.schedulePurge(userId, purgeAfter);
    await this.revokeAppleGrantOf(userId);
    this.events.emit(USER_EVENTS.deleted, { userId } satisfies UserLifecycleEvent);
    this.logger.log(`account_deleted userId=${userId}`);
    return { deletedAt: now, purgeAt: purgeAfter };
  }

  /** P1.2: an under-18 account is deleted at once, purged now, and its identities blocked for 365 days. */
  async deleteUnderage(userId: string, identities: Parameters<UnderageBlockService['block']>[0]) {
    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      await this.underage.block(identities, tx);
      await tx.user.update({
        where: { id: userId },
        data: { status: MemberStatus.DELETED, deletedAt: now, purgeAfter: now, statusBeforeDeletion: null },
      });
      await this.sessions.revokeAllForUser(userId, tx);
    });
    await this.schedulePurge(userId, now);
    await this.revokeAppleGrantOf(userId);
    this.events.emit(USER_EVENTS.deleted, { userId } satisfies UserLifecycleEvent);
    this.logger.log(`account_deleted_underage userId=${userId}`);
  }

  /**
   * ACC-62: redeems the token from the `ACCOUNT_PENDING_DELETION` sign-in error,
   * sets the status back (`ACTIVE`, or `ONBOARDING` if it never finished) and
   * opens a session. Matches ended by the deletion stay ended.
   */
  async restoreAccount(restoreToken: string, device: DeviceInfo, meta: ClientMeta) {
    const userId = await redeemRestoreToken(this.redis, restoreToken);
    if (!userId) throw new UserError(UserErrorCode.RESTORE_UNAVAILABLE);

    const now = new Date();
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (
      !user ||
      user.status !== MemberStatus.DELETED ||
      user.purgedAt ||
      !user.purgeAfter ||
      user.purgeAfter <= now
    ) {
      throw new UserError(UserErrorCode.RESTORE_UNAVAILABLE);
    }
    // A suspension or ban that was in force when the member deleted comes back with the account.
    const previous = user.statusBeforeDeletion;
    const status =
      previous === MemberStatus.SUSPENDED || previous === MemberStatus.BANNED
        ? previous
        : user.onboardingCompletedAt
          ? MemberStatus.ACTIVE
          : MemberStatus.ONBOARDING;
    if (status === MemberStatus.BANNED) throw new UserError(UserErrorCode.ACCOUNT_BANNED);

    const { count } = await this.prisma.user.updateMany({
      where: { id: userId, status: MemberStatus.DELETED, purgedAt: null },
      data: { status, deletedAt: null, purgeAfter: null, deletionReason: null, statusBeforeDeletion: null },
    });
    if (!count) throw new UserError(UserErrorCode.RESTORE_UNAVAILABLE);
    await this.cancelPurge(userId, user.purgeAfter);
    this.events.emit(USER_EVENTS.restored, { userId } satisfies UserLifecycleEvent);
    this.logger.log(`account_restored userId=${userId}`);
    if (status === MemberStatus.SUSPENDED) assertSignInAllowed({ ...user, status, deletedAt: null });

    const restored = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    const session = await this.sessions.create(userId, device, meta);
    return {
      accessToken: session.accessToken,
      refreshToken: session.refreshToken,
      accessTokenExpiresAt: session.accessTokenExpiresAt,
      user: {
        id: restored.id,
        email: restored.email,
        name: restored.name,
        status: restored.status as MemberStatus,
      },
      isNewUser: false,
      needsConsent: !(await this.consents.hasCurrent(userId)),
    };
  }

  /** Delayed job at `purgeAfter`. The processor re-checks the row, so a stale job is harmless. */
  async schedulePurge(userId: string, at: Date) {
    const jobId = purgeJobId(userId, at);
    await this.queue.add(
      USERS_JOBS.purgeAccount,
      { userId },
      {
        jobId,
        delay: Math.max(0, at.getTime() - Date.now()),
        attempts: 10,
        backoff: { type: 'exponential', delay: 60_000 },
      },
    );
  }

  /**
   * ACC-108: re-enqueues purges lost from Redis (flush, failover, retries used up).
   * Picks accounts past `purgeAfter` by more than the grace below and not purged:
   * a missing job is added again, a failed one is retried. The purge job re-checks
   * the row, so a duplicate is harmless.
   */
  async requeueOverduePurges(graceMs = 60 * 60_000, batch = 500): Promise<number> {
    const overdue = await this.prisma.user.findMany({
      where: {
        status: MemberStatus.DELETED,
        purgedAt: null,
        purgeAfter: { lt: new Date(Date.now() - graceMs) },
      },
      select: { id: true, purgeAfter: true },
      orderBy: { purgeAfter: 'asc' },
      take: batch,
    });
    let requeued = 0;
    for (const user of overdue) {
      if (!user.purgeAfter) continue;
      const job = await this.queue.getJob(purgeJobId(user.id, user.purgeAfter));
      if (!job) {
        await this.schedulePurge(user.id, user.purgeAfter);
        requeued++;
      } else if (await job.isFailed()) {
        await job.retry('failed');
        requeued++;
      }
    }
    return requeued;
  }

  /** ACC-63: queued so a failing Apple call is retried and never blocks the deletion. */
  async scheduleAppleRevoke(job: RevokeAppleGrantJob) {
    try {
      await this.queue.add(USERS_JOBS.revokeAppleGrant, job, {
        attempts: 10,
        backoff: { type: 'exponential', delay: 60_000 },
      });
    } catch (error) {
      this.logger.warn(`apple revoke enqueue failed: ${(error as Error).message}`);
    }
  }

  private async revokeAppleGrantOf(userId: string) {
    const apple = await this.prisma.identity.findFirst({
      where: {
        userId,
        provider: AuthProvider.APPLE,
        refreshTokenEnc: { not: null },
        clientId: { not: null },
      },
      select: { refreshTokenEnc: true, clientId: true },
    });
    if (apple?.refreshTokenEnc && apple.clientId) {
      await this.scheduleAppleRevoke({ refreshTokenEnc: apple.refreshTokenEnc, clientId: apple.clientId });
    }
  }

  private async cancelPurge(userId: string, at: Date) {
    try {
      const job = await this.queue.getJob(purgeJobId(userId, at));
      if (job && !(await job.isActive())) await job.remove();
    } catch (error) {
      this.logger.warn(`purge job cancel failed userId=${userId}: ${(error as Error).message}`);
    }
  }
}
