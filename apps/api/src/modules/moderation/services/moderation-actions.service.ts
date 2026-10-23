import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Cron, CronExpression } from '@nestjs/schedule';
import type { Queue } from 'bullmq';
import {
  MemberStatus,
  ModerationErrorCode,
  DAY_MS,
  UserFlagType,
  ClearableField,
  ModerationActionType,
} from '@repo/core';
import type { BanEntry, ModerationAction, Prisma } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import { jobId } from '@queue/core';
import { MODERATION_JOBS, MODERATION_QUEUE, type ModerationJob } from '../jobs/moderation.jobs';
import { SessionService, type ClientMeta } from '@core/auth/session.service';
import { MatchEndedReason, MatchesService } from '@modules/matches';
import { UserFlagResolution } from '@modules/safety/safety.constants';
import { AdminAuditService } from '@core/audit/admin-audit.service';
import { AdminAuditAction, AdminAuditEntity } from '@core/audit/admin-audit-vocabulary';
import type { AdminAddBanEntryInput } from '../dtos/admin-add-ban-entry.input';
import type { AdminBanEntriesOutput } from '../dtos/admin-ban-entries.output';
import type { AdminModerateUserInput } from '../dtos/admin-moderate-user.input';
import type { AdminRemoveBanEntryInput } from '../dtos/admin-remove-ban-entry.input';
import { BanEntryModel, ModerationActionModel, ModerationNotice } from '../dtos/moderation.dto';
import { ModerationError } from '../moderation.errors';
import { BanEntryKind, CLEARABLE_COLUMN, MODERATION_RULES } from '../moderation.constants';
import { MODERATION_EVENTS, type ModerationActionEvent } from '../moderation.events';
import { decodeOffset, encodeOffset } from '../moderation.cursor';
import { ModerationBanListChecker } from './ban-list.checker';

const AUDIT_ACTION: Record<ModerationActionType, AdminAuditAction> = {
  [ModerationActionType.WARN]: AdminAuditAction.USER_WARN,
  [ModerationActionType.SUSPEND]: AdminAuditAction.USER_SUSPEND,
  [ModerationActionType.BAN]: AdminAuditAction.USER_BAN,
  [ModerationActionType.RESTORE]: AdminAuditAction.USER_RESTORE,
  [ModerationActionType.CLEAR_CONTENT]: AdminAuditAction.USER_CLEAR_CONTENT,
};

/** Actions the member is told about once on next open (MOD-33). */
const NOTICE_TYPES: string[] = [ModerationActionType.WARN, ModerationActionType.CLEAR_CONTENT];

/** Statuses a sanction moves away from, and `restore` moves back from. */
const SANCTIONED: string[] = [MemberStatus.SUSPENDED, MemberStatus.BANNED, MemberStatus.HIDDEN];

type Tx = Prisma.TransactionClient;

/**
 * Warn, suspend, ban and restore (moderation.md Actions), the member's warning
 * notices, and the ban-list screens (MOD-20..24). Every action commits with its
 * audit entry and its ban-list rows in one transaction (MOD-17, MOD-20);
 * session revocation, ending matches and the expiry job follow the commit.
 */
@Injectable()
export class ModerationActionsService {
  private readonly logger = new Logger(ModerationActionsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AdminAuditService,
    private readonly sessions: SessionService,
    private readonly matches: MatchesService,
    private readonly banList: ModerationBanListChecker,
    private readonly events: EventEmitter2,
    @InjectQueue(MODERATION_QUEUE) private readonly queue: Queue<ModerationJob>,
  ) {}

  /**
   * One sanction. `within` runs inside the same transaction (the report
   * resolution uses it so the report closes with the action, MOD-17).
   */
  async act(
    actorId: string | null,
    input: AdminModerateUserInput,
    meta: ClientMeta,
    within?: (tx: Tx, action: ModerationAction) => Promise<void>,
  ): Promise<ModerationActionModel> {
    const note = input.note?.trim() ?? '';
    const reason = input.reason?.trim() ?? '';
    if (note.length < MODERATION_RULES.noteMin) throw new ModerationError(ModerationErrorCode.NOTE_REQUIRED);
    if (!reason) throw new ModerationError(ModerationErrorCode.REASON_REQUIRED);
    if (input.type === ModerationActionType.SUSPEND && !input.days) {
      throw new ModerationError(ModerationErrorCode.INVALID_DURATION);
    }
    const field = input.type === ModerationActionType.CLEAR_CONTENT ? (input.field ?? null) : null;
    if (input.type === ModerationActionType.CLEAR_CONTENT && !field)
      throw new ModerationError(ModerationErrorCode.FIELD_REQUIRED);

    const now = new Date();
    const { action, before, after } = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({
        where: { id: input.userId },
        select: {
          status: true,
          suspendedUntil: true,
          deletedAt: true,
          purgedAt: true,
          statusBeforeDeletion: true,
          onboardingCompletedAt: true,
        },
      });
      if (!user || user.purgedAt) throw new ModerationError(ModerationErrorCode.NOT_FOUND);
      // A pending deletion keeps its status in `statusBeforeDeletion` (ACC-62); a sanction lands there.
      const current = user.deletedAt ? (user.statusBeforeDeletion ?? MemberStatus.ACTIVE) : user.status;
      if (input.type === ModerationActionType.SUSPEND && current === MemberStatus.BANNED) {
        throw new ModerationError(ModerationErrorCode.INVALID_TARGET);
      }

      const expiresAt =
        input.type === ModerationActionType.SUSPEND ? new Date(now.getTime() + input.days! * DAY_MS) : null;
      const action = await tx.moderationAction.create({
        data: {
          userId: input.userId,
          type: input.type,
          field,
          reason,
          note,
          expiresAt,
          actorId,
          reportId: input.reportId ?? null,
        },
      });

      let next: { status: string; suspendedUntil: Date | null } | null = null;
      const banEntries = { added: 0, removed: 0 };
      let cleared: { field: ClearableField; value: string | null } | null = null;
      switch (input.type) {
        case ModerationActionType.SUSPEND:
          next = { status: MemberStatus.SUSPENDED, suspendedUntil: expiresAt };
          break;
        case ModerationActionType.BAN:
          next = { status: MemberStatus.BANNED, suspendedUntil: null };
          banEntries.added = await this.writeBanEntries(tx, input.userId, action, actorId);
          break;
        case ModerationActionType.RESTORE:
          if (SANCTIONED.includes(current)) {
            next = {
              status: user.onboardingCompletedAt ? MemberStatus.ACTIVE : MemberStatus.ONBOARDING,
              suspendedUntil: null,
            };
          }
          banEntries.removed = await this.removeBanEntriesOf(tx, input.userId);
          break;
        case ModerationActionType.WARN:
          // A moderator looked and only warned: an auto-hide ends with it.
          if (current === MemberStatus.HIDDEN)
            next = { status: MemberStatus.ACTIVE, suspendedUntil: user.suspendedUntil };
          break;
        case ModerationActionType.CLEAR_CONTENT:
          cleared = await this.clearField(tx, input.userId, field!);
          break;
      }
      if (next) {
        await tx.user.update({
          where: { id: input.userId },
          data: user.deletedAt
            ? { statusBeforeDeletion: next.status, suspendedUntil: next.suspendedUntil }
            : { status: next.status, suspendedUntil: next.suspendedUntil },
        });
      }
      // The moderator's decision closes an open auto-hide (SAF-22); clearing a field alone does not.
      if (input.type !== ModerationActionType.CLEAR_CONTENT) {
        await tx.userFlag.updateMany({
          where: { userId: input.userId, type: UserFlagType.AUTO_HIDDEN, resolvedAt: null },
          data: { resolvedAt: now, resolution: input.type as unknown as UserFlagResolution },
        });
      }

      const before = { status: current, suspendedUntil: user.suspendedUntil };
      const after = next ?? before;
      await this.audit.record(
        {
          actorId,
          action: AUDIT_ACTION[input.type],
          entityType: AdminAuditEntity.USER,
          entityId: input.userId,
          before: cleared ? { ...before, [cleared.field]: cleared.value } : before,
          after: {
            ...after,
            actionId: action.id,
            reason,
            note,
            reportId: action.reportId,
            banEntries,
            field,
          },
          actorIp: meta.ip,
          userAgent: meta.userAgent,
        },
        tx,
      );
      if (within) await within(tx, action);
      return { action, before, after };
    });

    await this.afterCommit(action);
    this.logger.log(
      `moderation_action ${action.type} user=${action.userId} actor=${actorId ?? 'system'} ${before.status}→${after.status}`,
    );
    return toActionOutput(action);
  }

  private async afterCommit(action: ModerationAction): Promise<void> {
    const steps: Promise<unknown>[] = [];
    if (action.type === ModerationActionType.SUSPEND || action.type === ModerationActionType.BAN) {
      steps.push(this.sessions.revokeAllForUser(action.userId));
    }
    if (action.type === ModerationActionType.BAN) {
      // MAT-33: a ban ends the member's matches; restore does not reopen them.
      steps.push(this.matches.endAllFor(action.userId, MatchEndedReason.BANNED));
    }
    if (action.type === ModerationActionType.SUSPEND && action.expiresAt) {
      steps.push(
        this.queue.add(
          MODERATION_JOBS.endSuspension,
          { userId: action.userId, actionId: action.id },
          {
            jobId: jobId(MODERATION_JOBS.endSuspension, action.id),
            delay: Math.max(0, action.expiresAt.getTime() - Date.now()),
          },
        ),
      );
    }
    const results = await Promise.allSettled(steps);
    for (const result of results) {
      if (result.status === 'rejected')
        this.logger.error(`Post-action step failed: ${(result.reason as Error)?.message}`);
    }
    const event: ModerationActionEvent = {
      actionId: action.id,
      userId: action.userId,
      type: action.type as ModerationActionType,
      reason: action.reason,
      expiresAt: action.expiresAt,
    };
    this.events.emit(MODERATION_EVENTS.actionTaken, event);
  }

  /** `clear_content`: blanks one profile text field (or removes every prompt answer); the old value goes to the audit entry only. */
  private async clearField(
    tx: Tx,
    userId: string,
    field: ClearableField,
  ): Promise<{ field: ClearableField; value: string | null }> {
    if (field === ClearableField.PROMPTS) {
      // PRO-145: all answers go; the audit entry keeps them as `key: answer` lines.
      const prompts = await tx.profilePrompt.findMany({ where: { userId }, orderBy: { position: 'asc' } });
      await tx.profilePrompt.deleteMany({ where: { userId } });
      return {
        field,
        value: prompts.length ? prompts.map((p) => `${p.promptKey}: ${p.answer}`).join('\n') : null,
      };
    }
    const column = CLEARABLE_COLUMN[field];
    const profile = await tx.profile.findUnique({ where: { userId }, select: { [column]: true } });
    const value = (profile?.[column as keyof typeof profile] as string | null | undefined) ?? null;
    if (profile) await tx.profile.update({ where: { userId }, data: { [column]: null } });
    return { field, value };
  }

  // ---- suspension expiry -------------------------------------------------

  /** Ends a suspension at `until`, matches intact. A later suspension or a restore makes an old job a no-op. */
  async endSuspension(userId: string, actionId?: string): Promise<boolean> {
    const now = new Date();
    return this.prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({
        where: { id: userId },
        select: { status: true, suspendedUntil: true, deletedAt: true, statusBeforeDeletion: true },
      });
      if (!user) return false;
      const status = user.deletedAt ? user.statusBeforeDeletion : user.status;
      if (status !== MemberStatus.SUSPENDED || !user.suspendedUntil || user.suspendedUntil > now)
        return false;
      if (actionId) {
        const latest = await tx.moderationAction.findFirst({
          where: { userId, type: ModerationActionType.SUSPEND },
          orderBy: { createdAt: 'desc' },
          select: { id: true },
        });
        if (latest && latest.id !== actionId) return false;
      }
      await tx.user.update({
        where: { id: userId },
        data: user.deletedAt
          ? { statusBeforeDeletion: MemberStatus.ACTIVE, suspendedUntil: null }
          : { status: MemberStatus.ACTIVE, suspendedUntil: null },
      });
      await this.audit.record(
        {
          actorId: null,
          action: AdminAuditAction.USER_RESTORE,
          entityType: AdminAuditEntity.USER,
          entityId: userId,
          before: { status: MemberStatus.SUSPENDED, suspendedUntil: user.suspendedUntil },
          after: {
            status: MemberStatus.ACTIVE,
            suspendedUntil: null,
            reason: 'suspension_expired',
            actionId: actionId ?? null,
          },
        },
        tx,
      );
      return true;
    });
  }

  /** Backstop for lost expiry jobs. */
  async sweepExpiredSuspensions(): Promise<void> {
    try {
      const rows = await this.prisma.user.findMany({
        where: {
          suspendedUntil: { lte: new Date() },
          OR: [{ status: MemberStatus.SUSPENDED }, { statusBeforeDeletion: MemberStatus.SUSPENDED }],
        },
        select: { id: true },
        take: 500,
      });
      for (const { id } of rows) await this.endSuspension(id);
    } catch (error) {
      this.logger.warn(`Suspension sweep failed: ${(error as Error).message}`);
    }
  }

  // ---- history and notices -----------------------------------------------

  async history(userId: string): Promise<ModerationActionModel[]> {
    const rows = await this.prisma.moderationAction.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return rows.map(toActionOutput);
  }

  /** Warnings and cleared-content notices not yet acknowledged, oldest first; the app shows them one by one on open. */
  async notices(userId: string): Promise<ModerationNotice[]> {
    const rows = await this.prisma.moderationAction.findMany({
      where: { userId, type: { in: NOTICE_TYPES }, acknowledgedAt: null },
      orderBy: { createdAt: 'asc' },
      select: { id: true, type: true, field: true, createdAt: true },
    });
    return rows.map((row) => ({
      id: row.id,
      type: row.type as ModerationActionType,
      field: (row.field as ClearableField | null) ?? null,
      createdAt: row.createdAt,
    }));
  }

  async acknowledge(userId: string, actionId: string): Promise<boolean> {
    await this.prisma.moderationAction.updateMany({
      where: { id: actionId, userId, type: { in: NOTICE_TYPES }, acknowledgedAt: null },
      data: { acknowledgedAt: new Date() },
    });
    return true;
  }

  // ---- ban list ----------------------------------------------------------

  /** MOD-20: every identity value of the member; values already listed keep their original row. */
  private async writeBanEntries(
    tx: Tx,
    userId: string,
    action: ModerationAction,
    actorId: string | null,
  ): Promise<number> {
    const values = await this.banList.valuesOf(userId, tx);
    if (!values.length) return 0;
    const result = await tx.banEntry.createMany({
      data: values.map((v) => ({
        kind: v.kind,
        valueHash: v.valueHash,
        reason: action.reason,
        userId,
        actionId: action.id,
        actorId,
      })),
      skipDuplicates: true,
    });
    return result.count;
  }

  /** MOD-22: `restore` removes the entries its bans wrote; hand-added and `underage` entries stay (MOD-18). */
  private async removeBanEntriesOf(tx: Tx, userId: string): Promise<number> {
    const result = await tx.banEntry.deleteMany({
      where: {
        userId,
        actionId: { not: null },
        reason: { not: 'underage' },
        action: { type: ModerationActionType.BAN },
      },
    });
    return result.count;
  }

  async banEntries(first = 20, after?: string | null): Promise<AdminBanEntriesOutput> {
    const take = Math.min(Math.max(first, 1), MODERATION_RULES.pageSizeMax);
    const skip = decodeOffset(after);
    const rows = await this.prisma.banEntry.findMany({
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip,
      take: take + 1,
    });
    const page = rows.slice(0, take);
    const hasNextPage = rows.length > take;
    const actorIds = [...new Set(page.map((r) => r.actorId).filter((id): id is string => !!id))];
    const staff = actorIds.length
      ? await this.prisma.adminAccount.findMany({
          where: { id: { in: actorIds } },
          select: { id: true, email: true },
        })
      : [];
    const emailOf = new Map(staff.map((s) => [s.id, s.email]));
    return {
      data: page.map((row) => toBanEntryOutput(row, row.actorId ? (emailOf.get(row.actorId) ?? null) : null)),
      pageInfo: {
        hasNextPage,
        hasPreviousPage: skip > 0,
        startCursor: page.length ? encodeOffset(skip) : null,
        endCursor: hasNextPage ? encodeOffset(skip + take) : null,
      },
    };
  }

  /** MOD-23: hashed on the way in; an already-listed value returns its existing row. */
  async addBanEntry(actorId: string, input: AdminAddBanEntryInput, meta: ClientMeta): Promise<BanEntryModel> {
    const valueHash = this.banList.hashRaw(input.kind, input.value);
    const row = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.banEntry.findUnique({ where: { valueHash } });
      if (existing) return existing;
      const created = await tx.banEntry.create({
        data: { kind: input.kind, valueHash, reason: input.reason.trim(), note: input.note.trim(), actorId },
      });
      await this.audit.record(
        {
          actorId,
          action: AdminAuditAction.BAN_LIST_ADD,
          entityType: AdminAuditEntity.BAN_ENTRY,
          entityId: created.id,
          after: {
            kind: created.kind,
            hashPrefix: prefix(valueHash),
            reason: created.reason,
            note: created.note,
          },
          actorIp: meta.ip,
          userAgent: meta.userAgent,
        },
        tx,
      );
      return created;
    });
    const actor = row.actorId
      ? await this.prisma.adminAccount.findUnique({ where: { id: row.actorId }, select: { email: true } })
      : null;
    return toBanEntryOutput(row, actor?.email ?? null);
  }

  /** MOD-22: manual removal with a note, audited. */
  async removeBanEntry(actorId: string, input: AdminRemoveBanEntryInput, meta: ClientMeta): Promise<boolean> {
    await this.prisma.$transaction(async (tx) => {
      const row = await tx.banEntry.findUnique({ where: { id: input.id } });
      if (!row) throw new ModerationError(ModerationErrorCode.NOT_FOUND);
      await tx.banEntry.delete({ where: { id: row.id } });
      await this.audit.record(
        {
          actorId,
          action: AdminAuditAction.BAN_LIST_REMOVE,
          entityType: AdminAuditEntity.BAN_ENTRY,
          entityId: row.id,
          before: {
            kind: row.kind,
            hashPrefix: prefix(row.valueHash),
            reason: row.reason,
            userId: row.userId,
            actionId: row.actionId,
          },
          after: { note: input.note.trim() },
          actorIp: meta.ip,
          userAgent: meta.userAgent,
        },
        tx,
      );
    });
    return true;
  }
}

function prefix(hash: string): string {
  return hash.slice(0, 12);
}

export function toActionOutput(row: ModerationAction): ModerationActionModel {
  return {
    id: row.id,
    userId: row.userId,
    type: row.type as ModerationActionType,
    field: (row.field as ClearableField | null) ?? null,
    reason: row.reason,
    note: row.note,
    expiresAt: row.expiresAt,
    actorId: row.actorId,
    reportId: row.reportId,
    acknowledgedAt: row.acknowledgedAt,
    createdAt: row.createdAt,
  };
}

function toBanEntryOutput(row: BanEntry, actorEmail: string | null): BanEntryModel {
  return {
    id: row.id,
    kind: row.kind as BanEntryKind,
    hashPrefix: prefix(row.valueHash),
    reason: row.reason,
    userId: row.userId,
    actorId: row.actorId,
    actorEmail,
    actionId: row.actionId,
    createdAt: row.createdAt,
  };
}
