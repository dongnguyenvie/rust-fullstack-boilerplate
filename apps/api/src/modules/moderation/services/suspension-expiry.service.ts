import { Injectable, Logger } from '@nestjs/common';
import { MemberStatus, ModerationActionType } from '@repo/core';
import { PrismaService } from '@core/prisma/prisma.service';
import { AdminAuditService } from '@core/audit/admin-audit.service';
import { AdminAuditAction, AdminAuditEntity } from '@core/audit/admin-audit-vocabulary';

/**
 * The end of a suspension (MOD-32): the `end-suspension` job scheduled by
 * `ModerationActionsService` when it suspends, and the hourly sweep that backs
 * up lost jobs.
 */
@Injectable()
export class SuspensionExpiryService {
  // Logs keep the context of the service this was split from.
  private readonly logger = new Logger('ModerationActionsService');

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AdminAuditService,
  ) {}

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
}
