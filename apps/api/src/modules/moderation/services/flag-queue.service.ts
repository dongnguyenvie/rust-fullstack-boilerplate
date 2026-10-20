import { Injectable } from '@nestjs/common';
import { ModerationErrorCode, ModerationPriority, UserFlagType } from '@repo/core';
import type { UserFlag } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import type { ClientMeta } from '@modules/auth/services/session.service';
import { SafetyService } from '@modules/safety/safety.service';
import { SafetyFlagsService } from '@modules/safety/services/safety-flags.service';
import { UserFlagResolution } from '@modules/safety/safety.constants';
import { AdminAuditService } from '@modules/admin/services/admin-audit.service';
import { AdminAuditAction, AdminAuditEntity } from '@modules/admin/admin-audit-vocabulary';
import { AdminFlagQueueOutput } from '../dtos/admin-flag-queue.output';
import { FlagQueueItem } from '../dtos/moderation.dto';
import { ModerationError } from '../moderation.errors';
import { MODERATION_RULES } from '../moderation.constants';
import { decodeOffset, encodeOffset } from '../moderation.cursor';

type Member = { firstName: string | null; status: string };

/**
 * The flags queue (MOD-39): unresolved automatic flags, urgent first, then
 * oldest. Dismissing closes the flag; an `AUTO_HIDDEN` dismiss also lifts the
 * hide (SAF-22). Sanctions go through the user page and close flags there (MOD-32).
 */
@Injectable()
export class FlagQueueService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AdminAuditService,
    private readonly safety: SafetyService,
    private readonly flags: SafetyFlagsService,
  ) {}

  async flagQueue(
    type: UserFlagType | null | undefined,
    first = 20,
    after?: string | null,
  ): Promise<AdminFlagQueueOutput> {
    const take = Math.min(Math.max(first, 1), MODERATION_RULES.pageSizeMax);
    const skip = decodeOffset(after);
    const rows = await this.prisma.userFlag.findMany({
      where: { resolvedAt: null, ...(type ? { type } : {}) },
      // 'URGENT' sorts after 'NORMAL', so descending puts urgent first.
      orderBy: [{ priority: 'desc' }, { createdAt: 'asc' }, { id: 'asc' }],
      skip,
      take: take + 1,
    });
    const page = rows.slice(0, take);
    const members = await this.members(page.map((f) => f.userId));
    const hasNextPage = rows.length > take;
    return {
      data: page.map((f) => toFlagItem(f, members.get(f.userId))),
      pageInfo: {
        hasNextPage,
        hasPreviousPage: skip > 0,
        startCursor: page.length ? encodeOffset(skip) : null,
        endCursor: hasNextPage ? encodeOffset(skip + take) : null,
      },
    };
  }

  /** MOD-39: dismiss one open flag, audited as `flag.dismiss`. */
  async dismiss(actorId: string, id: string, meta: ClientMeta): Promise<FlagQueueItem> {
    const flag = await this.prisma.userFlag.findUnique({ where: { id } });
    if (!flag) throw new ModerationError(ModerationErrorCode.NOT_FOUND);
    if (flag.resolvedAt) throw new ModerationError(ModerationErrorCode.ALREADY_RESOLVED);

    if (flag.type === UserFlagType.AUTO_HIDDEN) {
      await this.safety.liftAutoHide(flag.userId, UserFlagResolution.DISMISS);
    } else {
      await this.flags.resolve(flag.userId, flag.type as UserFlagType, UserFlagResolution.DISMISS);
    }
    await this.audit.record({
      actorId,
      action: AdminAuditAction.FLAG_DISMISS,
      entityType: AdminAuditEntity.USER_FLAG,
      entityId: flag.id,
      targetUserId: flag.userId,
      before: { type: flag.type, details: flag.details },
      after: { resolution: UserFlagResolution.DISMISS },
      actorIp: meta.ip,
      userAgent: meta.userAgent,
    });

    const updated = await this.prisma.userFlag.findUniqueOrThrow({ where: { id } });
    const members = await this.members([flag.userId]);
    return toFlagItem(updated, members.get(flag.userId));
  }

  private async members(userIds: string[]): Promise<Map<string, Member>> {
    const ids = [...new Set(userIds)];
    if (!ids.length) return new Map();
    const users = await this.prisma.user.findMany({
      where: { id: { in: ids } },
      select: { id: true, firstName: true, status: true },
    });
    return new Map(users.map((u) => [u.id, { firstName: u.firstName, status: u.status }]));
  }
}

function toFlagItem(flag: UserFlag, member: Member | undefined): FlagQueueItem {
  return {
    id: flag.id,
    userId: flag.userId,
    userName: member?.firstName ?? null,
    userStatus: member?.status ?? null,
    type: flag.type as UserFlagType,
    priority: flag.priority as ModerationPriority,
    details: flag.details ?? null,
    resolution: flag.resolution,
    createdAt: flag.createdAt,
    resolvedAt: flag.resolvedAt,
  };
}
