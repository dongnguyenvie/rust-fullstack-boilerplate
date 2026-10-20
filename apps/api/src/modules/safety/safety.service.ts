import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2, OnEvent } from '@nestjs/event-emitter';
import {
  MemberStatus,
  SafetyErrorCode,
  DAY_MS,
  ReportContext,
  ReportReason,
  ReportResolution,
  ModerationPriority,
  UserFlagType,
} from '@repo/core';
import type { Report } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import { RateLimiterService } from '@core/rate-limit/rate-limiter.service';
import { MatchEndedReason, MatchesService, orderedPair } from '@modules/matches';
import { ProfilesService } from '@modules/profiles';
import { USER_EVENTS, type UserLifecycleEvent } from '@modules/users/users.events';
import { ReportableContact, ReportUserInput } from './dtos/safety.dto';
import { SafetyError } from './safety.errors';
import {
  OPEN_REPORT_STATUSES,
  RATE_LIMITS,
  SAFETY_RULES,
  URGENT_REASONS,
  UserFlagResolution,
} from './safety.constants';
import {
  SAFETY_EVENTS,
  type AutoHiddenEvent,
  type BlockedEvent,
  type CapReachedEvent,
  type ReportedEvent,
} from './safety.events';
import { SafetyBlockChecker } from './safety-block.checker';
import { ReportEvidenceService } from './services/report-evidence.service';
import { SafetyFlagsService } from './services/safety-flags.service';

const DAY_S = 24 * 60 * 60;

/**
 * Block (SAF-1..7), report with evidence (SAF-9..17), past contacts (SAF-13)
 * and auto-hide (SAF-16, SAF-18..23). Other modules ask `isBlockedEitherWay` /
 * `blockedIds`, or go through `BLOCK_CHECKER`.
 */
@Injectable()
export class SafetyService {
  private readonly logger = new Logger(SafetyService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly events: EventEmitter2,
    private readonly limiter: RateLimiterService,
    private readonly checker: SafetyBlockChecker,
    private readonly evidence: ReportEvidenceService,
    private readonly flags: SafetyFlagsService,
    private readonly matches: MatchesService,
    private readonly profiles: ProfilesService,
  ) {}

  isBlockedEitherWay(a: string, b: string): Promise<boolean> {
    return this.checker.isBlockedEitherWay(a, b);
  }

  blockedIds(userId: string): Promise<string[]> {
    return this.checker.blockedIds(userId);
  }

  // ---- block -------------------------------------------------------------

  /**
   * SAF-1..7. Idempotent; ends the pair's match with the generic `match.removed`
   * (SAF-5), which also closes the conversation for both (CHA-25). There is no
   * unblock (SAF-6).
   */
  async block(blockerId: string, blockedId: string): Promise<boolean> {
    await this.assertTarget(blockerId, blockedId);
    const created = await this.prisma.block.createMany({
      data: [{ blockerId, blockedId }],
      skipDuplicates: true,
    });
    await this.afterBlock(blockerId, blockedId, created.count > 0);
    return true;
  }

  private async afterBlock(blockerId: string, blockedId: string, created: boolean): Promise<void> {
    await this.matches.endBetween(blockerId, blockedId, MatchEndedReason.BLOCK, blockerId);
    if (!created) return;
    const event: BlockedEvent = { blockerId, blockedId };
    this.events.emit(SAFETY_EVENTS.blocked, event);
  }

  // ---- report ------------------------------------------------------------

  /**
   * SAF-9..17. Always blocks too (SAF-10). The evidence snapshot is taken first,
   * while the conversation is still open. The reporter only learns it was
   * received (SAF-14).
   */
  async report(reporterId: string, input: ReportUserInput): Promise<boolean> {
    const { userId: reportedId, reason, context } = input;
    const details = input.details?.trim() || null;
    if (reason === ReportReason.OTHER && !details) throw new SafetyError(SafetyErrorCode.DETAILS_REQUIRED);
    await this.assertTarget(reporterId, reportedId);

    const key = `safety:rl:report:${reporterId}`;
    if (!(await this.limiter.consume(key, RATE_LIMITS.reportsPerDay, DAY_S))) {
      const event: CapReachedEvent = { userId: reporterId, cap: 'reports.perDay' };
      this.events.emit(SAFETY_EVENTS.capReached, event);
      throw new SafetyError(SafetyErrorCode.RATE_LIMITED, {
        retryAfterSeconds: await this.limiter.retryAfter(key, DAY_S),
      });
    }

    const conversationId = await this.conversationFor(
      reporterId,
      reportedId,
      context,
      input.conversationId ?? null,
    );
    const [snapshot, lowTrust] = await Promise.all([
      this.evidence.snapshot(reportedId, conversationId),
      this.isLowTrust(reporterId),
    ]);

    const now = new Date();
    const { report, blockCreated } = await this.prisma.$transaction(async (tx) => {
      const blocked = await tx.block.createMany({
        data: [{ blockerId: reporterId, blockedId: reportedId }],
        skipDuplicates: true,
      });
      const open = await tx.report.findFirst({
        where: {
          reporterId,
          reportedId,
          status: { in: OPEN_REPORT_STATUSES },
          createdAt: { gte: new Date(now.getTime() - SAFETY_RULES.reportMergeDays * DAY_MS) },
        },
        orderBy: { createdAt: 'desc' },
      });
      const row = open
        ? await tx.report.update({
            where: { id: open.id },
            data: {
              reasons: [...new Set([...open.reasons, reason])],
              details: details ?? open.details,
              conversationId: open.conversationId ?? conversationId,
              priority: priorityOf([...open.reasons, reason], open.priority),
            },
          })
        : await tx.report.create({
            data: {
              reporterId,
              reportedId,
              reasons: [reason],
              details,
              context,
              conversationId,
              priority: priorityOf([reason]),
              isLowTrust: lowTrust,
            },
          });
      await tx.reportSnapshot.create({ data: this.evidence.toCreateData(row.id, snapshot) });
      return { report: row, blockCreated: blocked.count > 0 };
    });

    await this.afterBlock(reporterId, reportedId, blockCreated);
    await this.evaluateAutoHide(report, reason);
    const event: ReportedEvent = {
      reportId: report.id,
      reporterId,
      reportedId,
      reasons: report.reasons as ReportReason[],
      context: report.context as ReportContext,
      priority: report.priority as ModerationPriority,
    };
    this.events.emit(SAFETY_EVENTS.reported, event);
    return true;
  }

  /**
   * SAF-13: people the viewer was matched with in the last 180 days, whoever
   * ended it, newest end first. Blocked pairs and members no longer visible
   * drop out through `publicProfiles`.
   */
  async reportableContacts(viewerId: string): Promise<ReportableContact[]> {
    const since = new Date(Date.now() - SAFETY_RULES.pastContactDays * DAY_MS);
    const rows = await this.prisma.match.findMany({
      where: { unmatchedAt: { gte: since }, OR: [{ userLowId: viewerId }, { userHighId: viewerId }] },
      orderBy: { unmatchedAt: 'desc' },
      take: SAFETY_RULES.pastContactsMax,
    });
    const otherOf = (m: (typeof rows)[number]) => (m.userLowId === viewerId ? m.userHighId : m.userLowId);
    const profiles = await this.profiles.publicProfiles(viewerId, rows.map(otherOf));
    const contacts: ReportableContact[] = [];
    for (const m of rows) {
      const profile = profiles.get(otherOf(m));
      if (!profile || !m.unmatchedAt) continue;
      contacts.push({
        userId: profile.userId,
        matchId: m.id,
        firstName: profile.firstName,
        photo: profile.photos[0] ?? null,
        matchedAt: m.createdAt,
        endedAt: m.unmatchedAt,
      });
    }
    return contacts;
  }

  // ---- auto-hide ---------------------------------------------------------

  /**
   * SAF-16: an `underage` report hides at once. SAF-18, SAF-19: otherwise open
   * reports from 3 distinct trusted reporters in 30 days. Low-trust reports
   * (SAF-17) trigger neither.
   */
  private async evaluateAutoHide(report: Report, reason: ReportReason): Promise<void> {
    if (report.isLowTrust) return;
    if (reason === ReportReason.UNDERAGE) return this.autoHide(report.reportedId, 'underage');

    const since = new Date(Date.now() - SAFETY_RULES.autoHideWindowDays * DAY_MS);
    const reporters = await this.prisma.report.findMany({
      where: {
        reportedId: report.reportedId,
        status: { in: OPEN_REPORT_STATUSES },
        isLowTrust: false,
        createdAt: { gte: since },
        OR: [{ resolution: null }, { resolution: { not: ReportResolution.NOT_A_VIOLATION } }],
      },
      distinct: ['reporterId'],
      select: { reporterId: true },
    });
    if (reporters.length >= SAFETY_RULES.autoHideReporters) await this.autoHide(report.reportedId, 'reports');
  }

  /**
   * SAF-20, SAF-23: `ACTIVE` → `HIDDEN` (a paused member stays paused; the open
   * flag keeps them out of decks through the discovery provider), an urgent
   * `AUTO_HIDDEN` flag, and every open report on them raised to urgent. Matches
   * and chats keep working; the member is told nothing (SAF-21).
   */
  private async autoHide(userId: string, reason: AutoHiddenEvent['reason']): Promise<void> {
    const already = await this.prisma.userFlag.findFirst({
      where: { userId, type: UserFlagType.AUTO_HIDDEN, resolvedAt: null },
      select: { id: true },
    });
    await this.prisma.$transaction([
      this.prisma.user.updateMany({
        where: { id: userId, status: MemberStatus.ACTIVE },
        data: { status: MemberStatus.HIDDEN },
      }),
      this.prisma.report.updateMany({
        where: { reportedId: userId, status: { in: OPEN_REPORT_STATUSES } },
        data: { priority: ModerationPriority.URGENT },
      }),
    ]);
    if (already) return;
    await this.flags.raise(userId, UserFlagType.AUTO_HIDDEN, ModerationPriority.URGENT, { reason });
    const event: AutoHiddenEvent = { userId, reason };
    this.events.emit(SAFETY_EVENTS.autoHidden, event);
  }

  /** SAF-22, for moderation: `dismiss` or `restore` lifts the auto-hide. */
  async liftAutoHide(
    userId: string,
    resolution: UserFlagResolution.DISMISS | UserFlagResolution.RESTORE,
  ): Promise<boolean> {
    const lifted = await this.flags.resolve(userId, UserFlagType.AUTO_HIDDEN, resolution);
    await this.prisma.user.updateMany({
      where: { id: userId, status: MemberStatus.HIDDEN },
      data: { status: MemberStatus.ACTIVE },
    });
    return lifted;
  }

  /** P2.7, ACC-61: blocks go only with the account purge. Reports and evidence stay for moderation. */
  @OnEvent(USER_EVENTS.purged)
  async onPurged({ userId }: UserLifecycleEvent): Promise<void> {
    try {
      await this.prisma.block.deleteMany({ where: { OR: [{ blockerId: userId }, { blockedId: userId }] } });
    } catch (error) {
      this.logger.error(`Block purge for ${userId} failed: ${(error as Error).message}`);
    }
  }

  // ---- helpers -----------------------------------------------------------

  /** SAF-7: not yourself; the target must be a member account that still exists. */
  private async assertTarget(actorId: string, targetId: string): Promise<void> {
    if (actorId === targetId) throw new SafetyError(SafetyErrorCode.INVALID_TARGET);
    const target = await this.prisma.user.findUnique({ where: { id: targetId }, select: { purgedAt: true } });
    if (!target || target.purgedAt) throw new SafetyError(SafetyErrorCode.NOT_FOUND);
  }

  /**
   * The conversation whose messages become evidence. A given id must be one the
   * reporter shares with the target (else `NOT_FOUND`); without one, chat-like
   * contexts use the pair's conversation if any.
   */
  private async conversationFor(
    reporterId: string,
    reportedId: string,
    context: ReportContext,
    conversationId: string | null,
  ): Promise<string | null> {
    if (conversationId) {
      const members = await this.prisma.conversationMember.findMany({
        where: { conversationId, userId: { in: [reporterId, reportedId] } },
        select: { userId: true },
      });
      if (members.length !== 2) throw new SafetyError(SafetyErrorCode.NOT_FOUND);
      return conversationId;
    }
    if (context === ReportContext.PROFILE) return null;
    const { low, high } = orderedPair(reporterId, reportedId);
    const match = await this.prisma.match.findUnique({
      where: { userLowId_userHighId: { userLowId: low, userHighId: high } },
      select: { id: true },
    });
    if (!match) return null;
    const conversation = await this.prisma.conversation.findUnique({
      where: { matchId: match.id },
      select: { id: true },
    });
    return conversation?.id ?? null;
  }

  /** SAF-17: banned, or 5+ reports dismissed as `not_a_violation` in 30 days. */
  private async isLowTrust(reporterId: string): Promise<boolean> {
    const since = new Date(Date.now() - SAFETY_RULES.lowTrustWindowDays * DAY_MS);
    const [user, dismissed] = await Promise.all([
      this.prisma.user.findUnique({ where: { id: reporterId }, select: { status: true } }),
      this.prisma.report.count({
        where: { reporterId, resolution: ReportResolution.NOT_A_VIOLATION, resolvedAt: { gte: since } },
      }),
    ]);
    return user?.status === MemberStatus.BANNED || dismissed >= SAFETY_RULES.lowTrustDismissed;
  }
}

function priorityOf(reasons: string[], current?: string): ModerationPriority {
  if (current === ModerationPriority.URGENT) return ModerationPriority.URGENT;
  return reasons.some((r) => URGENT_REASONS.includes(r as ReportReason))
    ? ModerationPriority.URGENT
    : ModerationPriority.NORMAL;
}
