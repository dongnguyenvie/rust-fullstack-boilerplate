import { Injectable, Logger } from '@nestjs/common';
import {
  ModerationErrorCode,
  ReportContext,
  ReportReason,
  ReportResolution,
  ReportStatus,
  ModerationPriority,
  UserFlagType,
  AppealStatus,
  DismissReason,
  PhotoReviewStatus,
  QueueItemType,
  ReportDecision,
} from '@repo/core';
import type { Report } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import { S3Service } from '@core/s3/s3.service';
import type { ClientMeta } from '@modules/auth/services/session.service';
import { SafetyService } from '@modules/safety/safety.service';
import type { ChatSnapshot, ProfileSnapshot } from '@modules/safety/services/report-evidence.service';
import { OPEN_REPORT_STATUSES, UserFlagResolution } from '@modules/safety/safety.constants';
import { AdminAuditService } from '@modules/admin/services/admin-audit.service';
import { AdminAuditAction, AdminAuditEntity } from '@modules/admin/admin-audit-vocabulary';
import {
  EvidencePhoto,
  ModerationQueueCounts,
  QueueClaim,
  ReportDetail,
  ReportQueueItem,
} from '../dtos/moderation.dto';
import type { AdminReportQueueOutput } from '../dtos/admin-report-queue.output';
import type { AdminResolveReportInput } from '../dtos/admin-resolve-report.input';
import { ModerationError } from '../moderation.errors';
import { MODERATION_RULES } from '../moderation.constants';
import { decodeOffset, encodeOffset } from '../moderation.cursor';
import { VerificationStatus } from '../verification.constants';
import { ModerationActionsService, toActionOutput } from './moderation-actions.service';
import { QueueClaimsService } from './queue-claims.service';

interface Target {
  status: string;
  firstName: string | null;
  autoHidden: boolean;
  openReports: number;
}

/**
 * The report queue (moderation.md Queues, MOD-13..15): auto-hidden targets
 * first, then urgent, then the target's open-report count, then oldest.
 * Opening a report logs `evidence_viewed` (MOD-27); the chat snapshot needs
 * `evidence:read`.
 */
@Injectable()
export class ReportQueueService {
  private readonly logger = new Logger(ReportQueueService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly s3: S3Service,
    private readonly audit: AdminAuditService,
    private readonly actions: ModerationActionsService,
    private readonly safety: SafetyService,
    private readonly claims: QueueClaimsService,
  ) {}

  /** `status` null = open (OPEN and IN_REVIEW); `reason` keeps reports that list it. */
  async reportQueue(
    status: ReportStatus | null | undefined,
    first = 20,
    after?: string | null,
    reason?: ReportReason | null,
  ): Promise<AdminReportQueueOutput> {
    const take = Math.min(Math.max(first, 1), MODERATION_RULES.pageSizeMax);
    const skip = decodeOffset(after);
    const statuses = status ? [status] : OPEN_REPORT_STATUSES;
    const open = OPEN_REPORT_STATUSES;
    const ordered = await this.prisma.$queryRaw<{ id: string }[]>`
      SELECT r.id
      FROM reports r
      WHERE r.status = ANY(${statuses}::text[])
        AND (${reason ?? null}::text IS NULL OR ${reason ?? null}::text = ANY(r.reasons))
      ORDER BY
        EXISTS (
          SELECT 1 FROM user_flags f
          WHERE f.user_id = r.reported_id AND f.type = ${UserFlagType.AUTO_HIDDEN} AND f.resolved_at IS NULL
        ) DESC,
        (r.priority = ${ModerationPriority.URGENT}) DESC,
        (SELECT count(*) FROM reports o WHERE o.reported_id = r.reported_id AND o.status = ANY(${open}::text[])) DESC,
        r.is_low_trust ASC,
        r.created_at ASC,
        r.id ASC
      OFFSET ${skip} LIMIT ${take + 1}`;
    const ids = ordered.slice(0, take).map((r) => r.id);
    const rows = ids.length ? await this.prisma.report.findMany({ where: { id: { in: ids } } }) : [];
    const byId = new Map(rows.map((r) => [r.id, r]));
    const page = ids.map((id) => byId.get(id)).filter((r): r is Report => !!r);
    const [targets, claims] = await Promise.all([
      this.targets(page.map((r) => r.reportedId)),
      this.claims.claimsFor(
        QueueItemType.REPORT,
        page.map((r) => r.id),
      ),
    ]);
    const hasNextPage = ordered.length > take;
    return {
      data: page.map((r) => toQueueItem(r, targets.get(r.reportedId), claims.get(r.id))),
      pageInfo: {
        hasNextPage,
        hasPreviousPage: skip > 0,
        startCursor: page.length ? encodeOffset(skip) : null,
        endCursor: hasNextPage ? encodeOffset(skip + take) : null,
      },
    };
  }

  /** MOD-92: queue counts for the admin home and the report status tabs. */
  async queueCounts(actorId: string): Promise<ModerationQueueCounts> {
    const now = new Date();
    const [
      byStatus,
      autoHidden,
      pendingPhotos,
      oldestReport,
      oldestPhoto,
      myClaims,
      openFlags,
      pendingVerifications,
      oldestVerification,
      pendingAppeals,
    ] = await Promise.all([
      this.prisma.report.groupBy({ by: ['status'], _count: { _all: true } }),
      this.prisma.userFlag.count({ where: { type: UserFlagType.AUTO_HIDDEN, resolvedAt: null } }),
      this.prisma.photoReview.count({ where: { status: PhotoReviewStatus.NEEDS_REVIEW } }),
      this.prisma.report.findFirst({
        where: { status: { in: OPEN_REPORT_STATUSES } },
        orderBy: { createdAt: 'asc' },
        select: { createdAt: true },
      }),
      this.prisma.photoReview.findFirst({
        where: { status: PhotoReviewStatus.NEEDS_REVIEW },
        orderBy: { createdAt: 'asc' },
        select: { createdAt: true },
      }),
      this.prisma.moderationClaim.count({ where: { moderatorId: actorId, expiresAt: { gt: now } } }),
      this.prisma.userFlag.count({ where: { resolvedAt: null } }),
      this.prisma.verificationRequest.count({ where: { status: VerificationStatus.PENDING } }),
      this.prisma.verificationRequest.findFirst({
        where: { status: VerificationStatus.PENDING },
        orderBy: { submittedAt: 'asc' },
        select: { submittedAt: true },
      }),
      this.prisma.banAppeal.count({ where: { status: AppealStatus.PENDING } }),
    ]);
    const countOf = new Map(byStatus.map((row) => [row.status, row._count._all]));
    return {
      reportsByStatus: Object.values(ReportStatus).map((status) => ({
        status,
        count: countOf.get(status) ?? 0,
      })),
      autoHidden,
      pendingPhotos,
      oldestOpenReportAt: oldestReport?.createdAt ?? null,
      oldestPendingPhotoAt: oldestPhoto?.createdAt ?? null,
      myClaims,
      openFlags,
      pendingVerifications,
      oldestPendingVerificationAt: oldestVerification?.submittedAt ?? null,
      pendingAppeals,
    };
  }

  /** MOD-14: reasons, notes, evidence, the target's other reports and sanctions. Reporter identity is for moderators only. */
  async report(
    actorId: string,
    id: string,
    canReadEvidence: boolean,
    meta: ClientMeta,
  ): Promise<ReportDetail> {
    const report = await this.prisma.report.findUnique({
      where: { id },
      include: { evidence: { orderBy: { createdAt: 'asc' } } },
    });
    if (!report) throw new ModerationError(ModerationErrorCode.NOT_FOUND);

    const [targets, others, actions, claims, reporter] = await Promise.all([
      this.targets([report.reportedId]),
      this.prisma.report.findMany({
        where: { reportedId: report.reportedId, id: { not: report.id } },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
      this.prisma.moderationAction.findMany({
        where: { userId: report.reportedId },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
      this.claims.claimsFor(QueueItemType.REPORT, [report.id]),
      this.prisma.user.findUnique({ where: { id: report.reporterId }, select: { firstName: true } }),
    ]);
    const target = targets.get(report.reportedId);

    const evidence = await Promise.all(
      report.evidence.map(async (row) => {
        const profile = row.profileSnapshot as unknown as ProfileSnapshot | null;
        const chat = canReadEvidence ? (row.chatSnapshot as unknown as ChatSnapshot | null) : null;
        return {
          id: row.id,
          profileSnapshot: profile,
          chatSnapshot: chat,
          photos: await this.signAll(
            (profile?.photos ?? []).map((p) => ({ photoId: p.photoId, key: p.key, bucket: p.bucket })),
          ),
          chatPhotos: await this.signAll(
            (chat?.messages ?? [])
              .filter((m) => m.photo)
              .map((m) => ({ photoId: m.id, key: m.photo!.key, bucket: m.photo!.bucket })),
          ),
          chatVoices: await this.signAll(
            (chat?.messages ?? [])
              .filter((m) => m.voice)
              .map((m) => ({ photoId: m.id, key: m.voice!.key, bucket: m.voice!.bucket })),
          ),
          createdAt: row.createdAt,
        };
      }),
    );

    // MOD-27: viewing evidence is logged.
    await this.audit.record({
      actorId,
      action: AdminAuditAction.EVIDENCE_VIEW,
      entityType: AdminAuditEntity.REPORT,
      entityId: report.id,
      after: {
        reportedId: report.reportedId,
        chat: canReadEvidence && report.evidence.some((e) => !!e.chatSnapshot),
      },
      actorIp: meta.ip,
      userAgent: meta.userAgent,
    });

    return {
      ...toQueueItem(report, target, claims.get(report.id)),
      reporterFirstName: reporter?.firstName ?? null,
      evidence,
      targetReports: others.map((r) => toQueueItem(r, target)),
      targetActions: actions.map(toActionOutput),
    };
  }

  /**
   * MOD-15. `DISMISS` closes this report and lifts the auto-hide when no other
   * open report remains (moderation.md Actions). `ACTION` applies the sanction
   * and closes every open report on the target in the same transaction.
   * Refused while another moderator holds the report (MOD-12); closing a
   * report drops its claim.
   */
  async resolve(actorId: string, input: AdminResolveReportInput, meta: ClientMeta): Promise<ReportQueueItem> {
    const report = await this.prisma.report.findUnique({ where: { id: input.reportId } });
    if (!report) throw new ModerationError(ModerationErrorCode.NOT_FOUND);
    if (!OPEN_REPORT_STATUSES.includes(report.status))
      throw new ModerationError(ModerationErrorCode.ALREADY_RESOLVED);
    const note = input.note.trim();
    if (note.length < MODERATION_RULES.noteMin) throw new ModerationError(ModerationErrorCode.NOTE_REQUIRED);
    await this.claims.assertFree(actorId, QueueItemType.REPORT, [report.id]);
    const now = new Date();

    if (input.decision === ReportDecision.DISMISS) {
      const resolution = (input.dismissReason ?? DismissReason.NO_ACTION) as unknown as ReportResolution;
      await this.prisma.$transaction(async (tx) => {
        const closed = await tx.report.updateMany({
          where: { id: report.id, status: { in: OPEN_REPORT_STATUSES } },
          data: { status: ReportStatus.DISMISSED, resolution, resolvedById: actorId, resolvedAt: now },
        });
        if (!closed.count) throw new ModerationError(ModerationErrorCode.ALREADY_RESOLVED);
        await this.claims.drop(QueueItemType.REPORT, [report.id], tx);
        await this.audit.record(
          {
            actorId,
            action: AdminAuditAction.REPORT_RESOLVE,
            entityType: AdminAuditEntity.REPORT,
            entityId: report.id,
            before: { status: report.status },
            after: { status: ReportStatus.DISMISSED, resolution, note, reportedId: report.reportedId },
            actorIp: meta.ip,
            userAgent: meta.userAgent,
          },
          tx,
        );
      });
      const stillOpen = await this.prisma.report.count({
        where: { reportedId: report.reportedId, status: { in: OPEN_REPORT_STATUSES } },
      });
      if (!stillOpen) await this.safety.liftAutoHide(report.reportedId, UserFlagResolution.DISMISS);
    } else {
      const action = input.action;
      if (!action) throw new ModerationError(ModerationErrorCode.ACTION_REQUIRED);
      await this.actions.act(
        actorId,
        { ...action, userId: report.reportedId, note, reportId: report.id },
        meta,
        async (tx, taken) => {
          const open = await tx.report.findMany({
            where: { reportedId: report.reportedId, status: { in: OPEN_REPORT_STATUSES } },
            select: { id: true },
          });
          if (!open.some((r) => r.id === report.id))
            throw new ModerationError(ModerationErrorCode.ALREADY_RESOLVED);
          await tx.report.updateMany({
            where: { id: { in: open.map((r) => r.id) } },
            data: {
              status: ReportStatus.ACTIONED,
              resolution: taken.type as unknown as ReportResolution,
              resolvedById: actorId,
              resolvedAt: now,
            },
          });
          await this.claims.drop(
            QueueItemType.REPORT,
            open.map((r) => r.id),
            tx,
          );
          await this.audit.record(
            {
              actorId,
              action: AdminAuditAction.REPORT_RESOLVE,
              entityType: AdminAuditEntity.REPORT,
              entityId: report.id,
              before: { status: report.status },
              after: {
                status: ReportStatus.ACTIONED,
                resolution: taken.type,
                actionId: taken.id,
                note,
                reportedId: report.reportedId,
                closedReportIds: open.map((r) => r.id),
              },
              actorIp: meta.ip,
              userAgent: meta.userAgent,
            },
            tx,
          );
        },
      );
    }

    const updated = await this.prisma.report.findUniqueOrThrow({ where: { id: report.id } });
    const targets = await this.targets([report.reportedId]);
    return toQueueItem(updated, targets.get(report.reportedId));
  }

  private async targets(userIds: string[]): Promise<Map<string, Target>> {
    const ids = [...new Set(userIds)];
    const result = new Map<string, Target>();
    if (!ids.length) return result;
    const [users, flags, counts] = await Promise.all([
      this.prisma.user.findMany({
        where: { id: { in: ids } },
        select: { id: true, status: true, firstName: true },
      }),
      this.prisma.userFlag.findMany({
        where: { userId: { in: ids }, type: UserFlagType.AUTO_HIDDEN, resolvedAt: null },
        select: { userId: true },
      }),
      this.prisma.report.groupBy({
        by: ['reportedId'],
        where: { reportedId: { in: ids }, status: { in: OPEN_REPORT_STATUSES } },
        _count: { _all: true },
      }),
    ]);
    const hidden = new Set(flags.map((f) => f.userId));
    const countOf = new Map(counts.map((c) => [c.reportedId, c._count._all]));
    for (const user of users) {
      result.set(user.id, {
        status: user.status,
        firstName: user.firstName,
        autoHidden: hidden.has(user.id),
        openReports: countOf.get(user.id) ?? 0,
      });
    }
    return result;
  }

  private async signAll(
    objects: { photoId: string | null; key: string; bucket: string }[],
  ): Promise<EvidencePhoto[]> {
    const signed = await Promise.all(
      objects.map(async (o) => {
        try {
          const { url } = await this.s3.createPresignedDownloadUrl({
            key: o.key,
            bucket: o.bucket,
            expiresIn: MODERATION_RULES.imageUrlTtlS,
          });
          return { photoId: o.photoId, url };
        } catch (error) {
          this.logger.warn(`Signing evidence ${o.key} failed: ${(error as Error).message}`);
          return null;
        }
      }),
    );
    return signed.filter((s): s is EvidencePhoto => !!s);
  }
}

function toQueueItem(row: Report, target: Target | undefined, claim?: QueueClaim): ReportQueueItem {
  return {
    id: row.id,
    reporterId: row.reporterId,
    reportedId: row.reportedId,
    reasons: row.reasons as ReportReason[],
    details: row.details,
    context: row.context as ReportContext,
    conversationId: row.conversationId,
    status: row.status as ReportStatus,
    priority: row.priority as ModerationPriority,
    lowTrust: row.isLowTrust,
    resolution: (row.resolution as ReportResolution | null) ?? null,
    resolvedBy: row.resolvedById,
    resolvedAt: row.resolvedAt,
    createdAt: row.createdAt,
    targetAutoHidden: target?.autoHidden ?? false,
    targetOpenReports: target?.openReports ?? 0,
    targetStatus: target?.status ?? 'UNKNOWN',
    targetFirstName: target?.firstName ?? null,
    claim: claim ?? null,
  };
}
