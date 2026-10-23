import { InjectQueue } from '@nestjs/bullmq';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Queue } from 'bullmq';
import { Expo, type ExpoPushMessage } from 'expo-server-sdk';
import { DevicePlatform, MemberStatus, SwipeAction, CallStatus } from '@repo/core';
import { PrismaService } from '@core/prisma/prisma.service';
import { RedisService } from '@core/redis/redis.service';
import { NOTIFICATIONS_JOBS, NOTIFICATIONS_QUEUE, type NotificationsJob, type PushJob, type ReceiptsJob } from '../jobs/notifications.jobs';
import { ChatsService } from '@modules/chats/chats.service';
import { VerificationStatus } from '@modules/moderation/verification.constants';
import { BLOCK_CHECKER, type BlockChecker } from '@modules/profiles';
import {
  ANDROID_CHANNELS,
  deepLink,
  NOTIFICATION_LIMITS,
  NotificationType,
  notificationKeys,
} from '../notifications.constants';
import { normalizeLocale, pushText } from '../notifications.strings';

/** Quiet rule 3: hidden and paused members keep their chats, so their pushes still go out. */
const PUSHABLE_STATUSES: string[] = [MemberStatus.ACTIVE, MemberStatus.PAUSED, MemberStatus.HIDDEN];

const PREFERENCE_FIELD = {
  [NotificationType.NEW_MATCH]: 'newMatch',
  [NotificationType.NEW_MESSAGE]: 'newMessage',
  [NotificationType.SUPER_LIKE]: 'superLike',
  // MAT-65: the expiry reminder follows the new-match toggle.
  [NotificationType.MATCH_EXPIRING]: 'newMatch',
  // CHA-116, CHA-117: calls follow the new-message toggle.
  [NotificationType.INCOMING_CALL]: 'newMessage',
  [NotificationType.MISSED_CALL]: 'newMessage',
  [NotificationType.VERIFICATION_DECIDED]: 'accountUpdates',
} as const;

/**
 * The worker side of NTF-1: re-checks the quiet rules at send time, builds the
 * localized payload and hands it to Expo; receipts are checked later (NTF-10).
 * A skipped push is not an error and is not retried.
 */
@Injectable()
export class PushDeliveryService {
  private readonly logger = new Logger(PushDeliveryService.name);
  private readonly expo: Expo;

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly chats: ChatsService,
    config: ConfigService,
    @InjectQueue(NOTIFICATIONS_QUEUE) private readonly queue: Queue<NotificationsJob>,
    @Inject(BLOCK_CHECKER) private readonly blocks: BlockChecker,
  ) {
    this.expo = new Expo({ accessToken: config.get<string>('push.expoAccessToken') });
  }

  /** Returns true when a push was handed to Expo. Throws only on transport failure, so BullMQ retries it. */
  async deliver(job: PushJob): Promise<boolean> {
    const context = await this.check(job);
    if (!context) return false;

    const tokens = await this.prisma.pushToken.findMany({
      where: { userId: job.recipientId, disabledAt: null },
    });
    const valid = tokens.filter((t) => Expo.isExpoPushToken(t.token));
    if (!valid.length) return false;

    const locale = normalizeLocale(context.recipientLocale);
    const count = job.type === NotificationType.NEW_MESSAGE ? await this.burstCount(job) : 1;
    const text = pushText(job.type, locale, {
      name: context.actorName,
      text: job.text,
      count,
      approved: context.approved,
    });
    const badge = await this.badge(job.recipientId);
    const target = this.target(job);

    const ringing = job.type === NotificationType.INCOMING_CALL;
    const messages: ExpoPushMessage[] = valid.map((t) => ({
      to: t.token,
      title: text.title,
      body: text.body,
      sound: 'default',
      badge,
      data: {
        type: job.type,
        matchId: job.matchId,
        conversationId: job.conversationId,
        callId: job.callId,
        verificationRequestId: job.verificationRequestId,
        url: target,
      },
      ...(t.platform === DevicePlatform.ANDROID && { channelId: this.channel(job.type) }),
      // CHA-116: rings now or never.
      ...(ringing && {
        priority: 'high' as const,
        ttl: NOTIFICATION_LIMITS.incomingCallTtlS,
        interruptionLevel: 'time-sensitive' as const,
        collapseId: job.callId,
      }),
      // NTF-3: a newer push in the same conversation replaces the earlier one.
      ...(job.type === NotificationType.NEW_MESSAGE &&
        job.conversationId && { collapseId: job.conversationId }),
    }));

    const sent: { id: string; token: string }[] = [];
    const rejected: string[] = [];
    for (const chunk of this.expo.chunkPushNotifications(messages)) {
      const tickets = await this.expo.sendPushNotificationsAsync(chunk);
      tickets.forEach((ticket, i) => {
        const token = String(chunk[i]?.to);
        if (ticket.status === 'ok') sent.push({ id: ticket.id, token });
        else if (ticket.details?.error === 'DeviceNotRegistered') rejected.push(token);
        else this.logger.warn(`Expo rejected a ${job.type} push: ${ticket.message}`);
      });
    }

    await this.disableTokens(rejected);
    if (sent.length) {
      await this.queue.add(NOTIFICATIONS_JOBS.receipts, { tickets: sent } satisfies ReceiptsJob, {
        delay: NOTIFICATION_LIMITS.receiptsDelayMs,
      });
    }
    return sent.length > 0;
  }

  /** NTF-10: asks Expo what happened to earlier tickets; `DeviceNotRegistered` disables the token. */
  async checkReceipts({ tickets }: ReceiptsJob): Promise<void> {
    const tokenOf = new Map(tickets.map((t) => [t.id, t.token]));
    const dead: string[] = [];
    for (const ids of this.expo.chunkPushNotificationReceiptIds(tickets.map((t) => t.id))) {
      const receipts = await this.expo.getPushNotificationReceiptsAsync(ids);
      for (const [id, receipt] of Object.entries(receipts)) {
        if (receipt.status !== 'error') continue;
        if (receipt.details?.error === 'DeviceNotRegistered') {
          const token = tokenOf.get(id);
          if (token) dead.push(token);
        } else {
          this.logger.warn(`Expo receipt error: ${receipt.message}`);
        }
      }
    }
    await this.disableTokens(dead);
  }

  async disableTokens(tokens: string[]): Promise<void> {
    if (!tokens.length) return;
    await this.prisma.pushToken.updateMany({
      where: { token: { in: tokens }, disabledAt: null },
      data: { disabledAt: new Date() },
    });
  }

  /** The quiet rules (notifications.md), checked now rather than when the job was queued. */
  private async check(
    job: PushJob,
  ): Promise<{ recipientLocale: string; actorName: string | null; approved?: boolean } | null> {
    const users = await this.prisma.user.findMany({
      where: { id: { in: [job.recipientId, job.actorId] }, status: { in: PUSHABLE_STATUSES } },
      select: { id: true, locale: true, firstName: true },
    });
    const recipient = users.find((u) => u.id === job.recipientId);
    const actor = users.find((u) => u.id === job.actorId);
    if (!recipient || !actor) return null;

    const prefs = await this.prisma.notificationPreference.findUnique({ where: { userId: job.recipientId } });
    if (prefs && !prefs[PREFERENCE_FIELD[job.type]]) return null;

    if (job.type === NotificationType.VERIFICATION_DECIDED) {
      // NTF-27: about the member themself, so no block or pair rule applies; the request must still be decided.
      const request = await this.prisma.verificationRequest.findUnique({
        where: { id: job.verificationRequestId },
        select: { userId: true, status: true },
      });
      if (!request || request.userId !== job.recipientId) return null;
      if (request.status !== VerificationStatus.APPROVED && request.status !== VerificationStatus.REJECTED)
        return null;
      return {
        recipientLocale: recipient.locale,
        actorName: null,
        approved: request.status === VerificationStatus.APPROVED,
      };
    }

    if ((await this.blocks.blockedAmong(job.recipientId, [job.actorId])).size) return null;

    if (!(await this.stillValid(job))) return null;
    return {
      recipientLocale: recipient.locale,
      actorName: job.type === NotificationType.SUPER_LIKE ? null : actor.firstName,
    };
  }

  private async stillValid(job: PushJob): Promise<boolean> {
    if (job.type === NotificationType.NEW_MATCH) {
      const match = await this.prisma.match.findUnique({
        where: { id: job.matchId },
        select: { unmatchedAt: true },
      });
      return !!match && !match.unmatchedAt;
    }
    if (job.type === NotificationType.MATCH_EXPIRING) {
      // MAT-65: still due at the queued time, and nobody has written yet.
      const match = await this.prisma.match.findUnique({
        where: { id: job.matchId },
        select: { unmatchedAt: true, expiresAt: true },
      });
      if (!match || match.unmatchedAt || match.expiresAt?.getTime() !== job.expiresAt) return false;
      const written = await this.prisma.conversation.findFirst({
        where: { matchId: job.matchId, lastMessageId: { not: null } },
        select: { id: true },
      });
      return !written;
    }
    if (job.type === NotificationType.INCOMING_CALL) {
      const call = await this.prisma.callSession.findUnique({
        where: { id: job.callId },
        select: { status: true },
      });
      return call?.status === CallStatus.RINGING;
    }
    if (job.type === NotificationType.NEW_MESSAGE || job.type === NotificationType.MISSED_CALL) {
      const conversation = await this.prisma.conversation.findUnique({
        where: { id: job.conversationId },
        select: { closedAt: true, matchId: true },
      });
      if (!conversation || conversation.closedAt) return false;
      const match = await this.prisma.match.findUnique({
        where: { id: conversation.matchId },
        select: { unmatchedAt: true },
      });
      if (!match || match.unmatchedAt) return false;
      // NTF-2: the recipient has the conversation open.
      return !(await this.chats.isViewing(job.recipientId, job.conversationId!));
    }
    // A rewound super like (DIS-50) is gone; one already sent is not recalled (DIS-54).
    const swipe = await this.prisma.swipe.findUnique({
      where: { swiperId_targetId: { swiperId: job.actorId, targetId: job.recipientId } },
      select: { action: true },
    });
    return swipe?.action === SwipeAction.SUPER_LIKE;
  }

  /** NTF-3: how many message pushes this conversation got in the current window, this one included. */
  private async burstCount(job: PushJob): Promise<number> {
    try {
      const client = this.redis.getClient();
      const key = notificationKeys.messageBurst(job.recipientId, job.conversationId!);
      const count = await client.incr(key);
      if (count === 1) await client.expire(key, NOTIFICATION_LIMITS.messageCollapseWindowS);
      return count;
    } catch {
      return 1;
    }
  }

  /** NTF-5: total unread across open conversations; the app clears it as the member reads. */
  private async badge(userId: string): Promise<number | undefined> {
    try {
      return (await this.chats.unreadSummary(userId)).messages;
    } catch {
      return undefined;
    }
  }

  private channel(type: NotificationType): string {
    if (type === NotificationType.INCOMING_CALL) return ANDROID_CHANNELS.calls;
    if (type === NotificationType.NEW_MESSAGE || type === NotificationType.MISSED_CALL)
      return ANDROID_CHANNELS.messages;
    return ANDROID_CHANNELS.matches;
  }

  private target(job: PushJob): string {
    if (job.type === NotificationType.NEW_MATCH || job.type === NotificationType.MATCH_EXPIRING)
      return deepLink.match(job.matchId!);
    if (job.type === NotificationType.INCOMING_CALL) return deepLink.call(job.callId!);
    if (job.type === NotificationType.NEW_MESSAGE || job.type === NotificationType.MISSED_CALL)
      return deepLink.chat(job.conversationId!);
    if (job.type === NotificationType.VERIFICATION_DECIDED) return deepLink.verification();
    return deepLink.discover();
  }
}
