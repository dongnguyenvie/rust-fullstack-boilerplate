import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { Queue } from 'bullmq';
import { Expo } from 'expo-server-sdk';
import { DevicePlatform, NotificationErrorCode, safeZone, todayInTimeZone, DAY_MS } from '@repo/core';
import { PrismaService } from '@core/prisma/prisma.service';
import { RateLimiterService } from '@core/rate-limit/rate-limiter.service';
import { RedisService } from '@core/redis/redis.service';
import { jobId } from '@queue/core';
import { NOTIFICATIONS_JOBS, NOTIFICATIONS_QUEUE, type NotificationsJob, type PushJob } from './jobs/notifications.jobs';
import { AUTH_EVENTS, type SignedOutEvent, type SignedOutEverywhereEvent } from '@modules/auth/auth.events';
import {
  CHAT_EVENTS,
  type MessageSentEvent,
  CALL_EVENTS,
  type CallMissedEvent,
  type CallRingingEvent,
} from '@modules/chats/chats.events';
import { MATCH_EXPIRY } from '@modules/matches/matches.constants';
import {
  MATCH_EVENTS,
  type MatchCreatedEvent,
  type MatchExtendedEvent,
} from '@modules/matches/matches.events';
import { VERIFICATION_EVENTS, type VerificationDecidedEvent } from '@modules/moderation/moderation.events';
import { SWIPE_EVENTS, type SwipeEvent } from '@modules/swipes/swipes.events';
import { USER_EVENTS, type UserLifecycleEvent } from '@modules/users/users.events';
import { NotificationError } from './notifications.errors';
import type { UpdateNotificationPreferencesInput } from './dtos/update-notification-preferences.input';
import { NOTIFICATION_LIMITS, NotificationType, notificationKeys } from './notifications.constants';
import { normalizeLocale } from './notifications.strings';

const DEFAULT_PREFERENCES = { newMatch: true, newMessage: true, superLike: true, accountUpdates: true };

/**
 * Push tokens (NTF-7..10), per-type settings (NTF-13) and the triggers that
 * enqueue one `notifications.push` job per notification (NTF-1). Whether the
 * push is still wanted is decided when the job runs (`PushDeliveryService`).
 */
@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly limiter: RateLimiterService,
    @InjectQueue(NOTIFICATIONS_QUEUE) private readonly queue: Queue<NotificationsJob>,
  ) {}

  /** NTF-7, NTF-8: one row per (member, device); a token seen on another member or device is reassigned. */
  async registerPushToken(
    userId: string,
    token: string,
    deviceId: string,
    platform: DevicePlatform,
  ): Promise<boolean> {
    if (!Expo.isExpoPushToken(token)) throw new NotificationError(NotificationErrorCode.INVALID_PUSH_TOKEN);
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { locale: true } });
    const locale = normalizeLocale(user?.locale);
    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      // The token is unique: free it from a different member or device first.
      await tx.pushToken.deleteMany({ where: { token, NOT: { userId, deviceId } } });
      await tx.pushToken.upsert({
        where: { userId_deviceId: { userId, deviceId } },
        create: { userId, deviceId, token, platform, locale, lastSeenAt: now },
        update: { token, platform, locale, lastSeenAt: now, disabledAt: null },
      });
    });
    return true;
  }

  async unregisterPushToken(userId: string, token: string): Promise<boolean> {
    await this.prisma.pushToken.deleteMany({ where: { userId, token } });
    return true;
  }

  async preferences(userId: string) {
    const row = await this.prisma.notificationPreference.findUnique({ where: { userId } });
    return row
      ? {
          newMatch: row.newMatch,
          newMessage: row.newMessage,
          superLike: row.superLike,
          accountUpdates: row.accountUpdates,
        }
      : { ...DEFAULT_PREFERENCES };
  }

  async updatePreferences(userId: string, input: UpdateNotificationPreferencesInput) {
    const data = {
      ...(input.newMatch != null && { newMatch: input.newMatch }),
      ...(input.newMessage != null && { newMessage: input.newMessage }),
      ...(input.superLike != null && { superLike: input.superLike }),
      ...(input.accountUpdates != null && { accountUpdates: input.accountUpdates }),
    };
    const row = await this.prisma.notificationPreference.upsert({
      where: { userId },
      create: { userId, ...data },
      update: data,
    });
    return {
      newMatch: row.newMatch,
      newMessage: row.newMessage,
      superLike: row.superLike,
      accountUpdates: row.accountUpdates,
    };
  }

  /** NTF-10: not seen for 90 days, or disabled for as long. Returns how many rows went. */
  async purgeStaleTokens(): Promise<number> {
    const cutoff = new Date(Date.now() - NOTIFICATION_LIMITS.tokenStaleDays * DAY_MS);
    const { count } = await this.prisma.pushToken.deleteMany({ where: { lastSeenAt: { lt: cutoff } } });
    return count;
  }

  // ---- NTF-9: sign-out and deletion ----

  @OnEvent(AUTH_EVENTS.signedOut)
  async onSignedOut({ userId, deviceId }: SignedOutEvent): Promise<void> {
    await this.dropTokens({ userId, deviceId });
  }

  @OnEvent(AUTH_EVENTS.signedOutEverywhere)
  async onSignedOutEverywhere({ userId }: SignedOutEverywhereEvent): Promise<void> {
    await this.dropTokens({ userId });
  }

  @OnEvent(USER_EVENTS.deleted)
  async onUserDeleted({ userId }: UserLifecycleEvent): Promise<void> {
    await this.dropTokens({ userId });
  }

  @OnEvent(USER_EVENTS.purged)
  async onUserPurged({ userId }: UserLifecycleEvent): Promise<void> {
    await this.dropTokens({ userId });
    await this.prisma.notificationPreference.deleteMany({ where: { userId } });
  }

  private async dropTokens(where: { userId: string; deviceId?: string }): Promise<void> {
    try {
      await this.prisma.pushToken.deleteMany({ where });
    } catch (error) {
      this.logger.error(`Dropping push tokens of ${where.userId} failed: ${(error as Error).message}`);
    }
  }

  // ---- Triggers ----

  /** Both members get `new_match` (notifications.md Types); the job id keeps it to once each (P5.4). */
  @OnEvent(MATCH_EVENTS.created)
  async onMatchCreated(event: MatchCreatedEvent): Promise<void> {
    const pairs: [string, string][] = [
      [event.userLowId, event.userHighId],
      [event.userHighId, event.userLowId],
    ];
    for (const [recipientId, actorId] of pairs) {
      await this.enqueue(
        { type: NotificationType.NEW_MATCH, recipientId, actorId, matchId: event.matchId },
        `match-${event.matchId}-${recipientId}`,
      );
    }
    if (event.expiresAt)
      await this.scheduleExpiryReminders(event.matchId, [event.userLowId, event.userHighId], event.expiresAt);
  }

  /** MAT-65: a new reminder for the new expiry; the one queued for the old time skips itself. */
  @OnEvent(MATCH_EVENTS.extended)
  async onMatchExtended(event: MatchExtendedEvent): Promise<void> {
    await this.scheduleExpiryReminders(event.matchId, [event.userLowId, event.userHighId], event.expiresAt);
  }

  /** MAT-65: `match_expiring` to both members 3 h before `expiresAt`, once per expiry time. */
  private async scheduleExpiryReminders(
    matchId: string,
    pair: [string, string],
    expiresAt: Date,
  ): Promise<void> {
    const at = expiresAt.getTime();
    const delay = at - MATCH_EXPIRY.reminderLeadMs - Date.now();
    if (delay <= 0) return;
    const pairs: [string, string][] = [pair, [pair[1], pair[0]]];
    for (const [recipientId, actorId] of pairs) {
      await this.enqueue(
        { type: NotificationType.MATCH_EXPIRING, recipientId, actorId, matchId, expiresAt: at },
        `match-expiring-${matchId}-${recipientId}-${at}`,
        delay,
      );
    }
  }

  @OnEvent(CHAT_EVENTS.messageSent)
  async onMessageSent(event: MessageSentEvent): Promise<void> {
    await this.enqueue(
      {
        type: NotificationType.NEW_MESSAGE,
        recipientId: event.recipientId,
        actorId: event.senderId,
        matchId: event.matchId,
        conversationId: event.conversationId,
        text: event.text?.slice(0, NOTIFICATION_LIMITS.previewMax) ?? null,
      },
      `message-${event.messageId}`,
    );
  }

  /** CHA-116: the job checks the call still rings when it runs. */
  @OnEvent(CALL_EVENTS.ringing)
  async onCallRinging(event: CallRingingEvent): Promise<void> {
    await this.enqueue(
      {
        type: NotificationType.INCOMING_CALL,
        recipientId: event.calleeId,
        actorId: event.callerId,
        conversationId: event.conversationId,
        callId: event.callId,
      },
      `call-${event.callId}`,
    );
  }

  /** CHA-117. */
  @OnEvent(CALL_EVENTS.missed)
  async onCallMissed(event: CallMissedEvent): Promise<void> {
    await this.enqueue(
      {
        type: NotificationType.MISSED_CALL,
        recipientId: event.calleeId,
        actorId: event.callerId,
        conversationId: event.conversationId,
        callId: event.callId,
      },
      `missed-call-${event.callId}`,
    );
  }

  /** NTF-4. A super like that completed a match is covered by `new_match`. */
  @OnEvent(SWIPE_EVENTS.superLiked)
  async onSuperLiked(event: SwipeEvent): Promise<void> {
    if (event.matchId) return;
    try {
      const client = this.redis.getClient();
      // ENG-89: the per-day cap follows the receiver's own day.
      const receiver = await this.prisma.user.findUnique({
        where: { id: event.targetId },
        select: { timeZone: true },
      });
      const day = todayInTimeZone(safeZone(receiver?.timeZone));
      const dayKey = notificationKeys.superLikeDay(event.targetId, day);
      const pair = await client.set(
        notificationKeys.superLikePair(event.swiperId, event.targetId),
        '1',
        'EX',
        NOTIFICATION_LIMITS.superLikePairTtlS,
        'NX',
      );
      if (pair !== 'OK') return;
      if (!(await this.limiter.consume(dayKey, NOTIFICATION_LIMITS.superLikePerDay, 24 * 60 * 60))) return;
    } catch {
      // Redis down: send rather than drop; the worker still checks everything else.
    }
    await this.enqueue(
      { type: NotificationType.SUPER_LIKE, recipientId: event.targetId, actorId: event.swiperId },
      `super-like-${event.swipeId}`,
    );
  }

  /** NTF-27: the member hears about the decision; the actor is the member themself. */
  @OnEvent(VERIFICATION_EVENTS.decided)
  async onVerificationDecided(event: VerificationDecidedEvent): Promise<void> {
    await this.enqueue(
      {
        type: NotificationType.VERIFICATION_DECIDED,
        recipientId: event.userId,
        actorId: event.userId,
        verificationRequestId: event.requestId,
      },
      `verification-${event.requestId}`,
    );
  }

  private async enqueue(job: PushJob, key: string, delay?: number): Promise<void> {
    try {
      await this.queue.add(NOTIFICATIONS_JOBS.push, job, {
        jobId: jobId(NOTIFICATIONS_JOBS.push, key),
        ...(delay && { delay }),
      });
    } catch (error) {
      this.logger.error(`Enqueueing ${job.type} for ${job.recipientId} failed: ${(error as Error).message}`);
    }
  }
}
