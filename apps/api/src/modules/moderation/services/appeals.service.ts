import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  Locale,
  MemberStatus,
  ModerationErrorCode,
  ReportReason,
  ReportStatus,
  AppealDecision,
  AppealStatus,
  ModerationActionType,
} from '@repo/core';
import type { BanAppeal as BanAppealRow, Prisma } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import { RedisService } from '@core/redis/redis.service';
import { EMAIL_SERVICE, type IEmailService } from '@core/email/email.service.interface';
import { isUniqueViolation } from '@shared/utils/unique-violation.util';
import type { ClientMeta } from '@modules/auth/services/session.service';
import { isPhoneUserEmail } from '@modules/auth/utils/email.util';
import { AdminAuditService } from '@modules/admin/services/admin-audit.service';
import { AdminAuditAction, AdminAuditEntity } from '@modules/admin/admin-audit-vocabulary';
import type { AdminAppealQueueOutput } from '../dtos/admin-appeal-queue.output';
import type { AdminDecideBanAppealInput } from '../dtos/admin-decide-ban-appeal.input';
import type { AdminModerateUserInput } from '../dtos/admin-moderate-user.input';
import { AppealQueueItem, AppealReport, BanAppeal } from '../dtos/appeal.dto';
import type { SubmitBanAppealInput } from '../dtos/submit-ban-appeal.input';
import { ModerationError } from '../moderation.errors';
import { APPEAL_OVERTURNED_REASON, MODERATION_RULES, UNAPPEALABLE_REASON } from '../moderation.constants';
import { decodeOffset, encodeOffset } from '../moderation.cursor';
import { redeemAppealToken } from '../providers/appeal-offers.provider';
import { ModerationActionsService } from './moderation-actions.service';

type Tx = Prisma.TransactionClient;

/** The status a sanction of each type leaves, to tell whether it still applies. */
const SANCTION_STATUS: Partial<Record<ModerationActionType, MemberStatus>> = {
  [ModerationActionType.BAN]: MemberStatus.BANNED,
  [ModerationActionType.SUSPEND]: MemberStatus.SUSPENDED,
};

/**
 * Ban and suspension appeals (moderation.md Appeals, MOD-80..90): submitted
 * without a session through the sign-in's appeal token, worked oldest first,
 * upheld or overturned (a `restore`) with an internal note, and mailed.
 */
@Injectable()
export class AppealsService {
  private readonly logger = new Logger(AppealsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly audit: AdminAuditService,
    private readonly actions: ModerationActionsService,
    private readonly config: ConfigService,
    @Inject(EMAIL_SERVICE) private readonly email: IEmailService,
  ) {}

  // ---- member side ---------------------------------------------------------

  /** MOD-82: validates, then burns (the resolver's `@PublicRateLimit` limits per IP) the token and files the appeal. */
  async submit(input: SubmitBanAppealInput, meta: ClientMeta): Promise<BanAppeal> {
    const message = input.message.trim();
    if (
      message.length < MODERATION_RULES.appealMessageMin ||
      message.length > MODERATION_RULES.appealMessageMax
    ) {
      throw new ModerationError(ModerationErrorCode.MESSAGE_LENGTH, {
        min: MODERATION_RULES.appealMessageMin,
        max: MODERATION_RULES.appealMessageMax,
      });
    }
    const claim = await redeemAppealToken(this.redis, input.appealToken.trim());
    if (!claim) throw new ModerationError(ModerationErrorCode.APPEAL_TOKEN_INVALID);
    const action = await this.prisma.moderationAction.findUnique({
      where: { id: claim.actionId },
      include: { appeal: true },
    });
    if (!action || action.userId !== claim.userId)
      throw new ModerationError(ModerationErrorCode.APPEAL_TOKEN_INVALID);
    if (action.appeal) throw new ModerationError(ModerationErrorCode.ALREADY_APPEALED);
    if (!(await this.stillApplies(action.userId, action.type as ModerationActionType))) {
      throw new ModerationError(ModerationErrorCode.NOT_ELIGIBLE);
    }
    if (action.type === ModerationActionType.BAN && action.reason === UNAPPEALABLE_REASON) {
      throw new ModerationError(ModerationErrorCode.NOT_ELIGIBLE);
    }

    try {
      const row = await this.prisma.banAppeal.create({
        data: {
          userId: action.userId,
          actionId: action.id,
          sanctionType: action.type,
          message,
          locale: input.locale === Locale.VI ? Locale.VI : Locale.EN,
          ip: meta.ip ?? null,
        },
      });
      this.logger.log(`appeal_submitted id=${row.id} user=${row.userId} action=${row.actionId}`);
      return toBanAppeal(row);
    } catch (error) {
      if (isUniqueViolation(error)) throw new ModerationError(ModerationErrorCode.ALREADY_APPEALED);
      throw error;
    }
  }

  /** The member is still under this kind of sanction (a suspension that ran out no longer is). */
  private async stillApplies(
    userId: string,
    type: ModerationActionType,
    tx: Tx = this.prisma,
  ): Promise<boolean> {
    const status = SANCTION_STATUS[type];
    if (!status) return false;
    const user = await tx.user.findUnique({
      where: { id: userId },
      select: { status: true, statusBeforeDeletion: true, deletedAt: true, suspendedUntil: true },
    });
    if (!user) return false;
    const current = user.deletedAt ? user.statusBeforeDeletion : user.status;
    if (current !== status) return false;
    return status !== MemberStatus.SUSPENDED || !user.suspendedUntil || user.suspendedUntil > new Date();
  }

  // ---- admin queue ---------------------------------------------------------

  /** MOD-84: pending oldest first; decided ones newest first. */
  async queue(
    status: AppealStatus | null,
    first = 20,
    after?: string | null,
  ): Promise<AdminAppealQueueOutput> {
    const wanted = status ?? AppealStatus.PENDING;
    const take = Math.min(Math.max(first, 1), MODERATION_RULES.pageSizeMax);
    const skip = decodeOffset(after);
    const order = wanted === AppealStatus.PENDING ? 'asc' : 'desc';
    const rows = await this.prisma.banAppeal.findMany({
      where: { status: wanted },
      orderBy: [{ createdAt: order }, { id: order }],
      skip,
      take: take + 1,
      include: { action: { include: { _count: { select: { banEntries: true } } } } },
    });
    const page = rows.slice(0, take);
    const hasNextPage = rows.length > take;
    return {
      data: await this.toItems(page),
      pageInfo: {
        hasNextPage,
        hasPreviousPage: skip > 0,
        startCursor: page.length ? encodeOffset(skip) : null,
        endCursor: hasNextPage ? encodeOffset(skip + take) : null,
      },
    };
  }

  private async toItems(rows: Awaited<ReturnType<AppealsService['load']>>[]): Promise<AppealQueueItem[]> {
    if (!rows.length) return [];
    const userIds = [...new Set(rows.map((r) => r.userId))];
    const staffIds = [...new Set(rows.map((r) => r.action.actorId).filter((id): id is string => !!id))];
    const [members, staff, reports] = await Promise.all([
      this.prisma.user.findMany({
        where: { id: { in: userIds } },
        select: { id: true, name: true, status: true },
      }),
      this.prisma.adminAccount.findMany({
        where: { id: { in: staffIds } },
        select: { id: true, email: true },
      }),
      Promise.all(
        userIds.map((reportedId) =>
          this.prisma.report.findMany({
            where: { reportedId },
            orderBy: { createdAt: 'desc' },
            take: MODERATION_RULES.appealReportsShown,
            include: { _count: { select: { evidence: true } } },
          }),
        ),
      ),
    ]);
    const memberOf = new Map(members.map((m) => [m.id, m]));
    // Staff are AdminAccounts, which carry no name: the email is what the console shows.
    const staffName = new Map(staff.map((s) => [s.id, s.email]));
    const reportsOf = new Map<string, AppealReport[]>(
      userIds.map((id, index) => [
        id,
        (reports[index] ?? []).map((r) => ({
          id: r.id,
          reasons: r.reasons as ReportReason[],
          details: r.details,
          status: r.status as ReportStatus,
          resolution: r.resolution,
          evidenceCount: r._count.evidence,
          createdAt: r.createdAt,
        })),
      ]),
    );
    return rows.map((row) => {
      const member = memberOf.get(row.userId);
      return {
        id: row.id,
        status: row.status as AppealStatus,
        message: row.message,
        locale: row.locale,
        userId: row.userId,
        userName: member?.name ?? null,
        userStatus: member?.status ?? null,
        action: {
          id: row.action.id,
          type: row.action.type as ModerationActionType,
          reason: row.action.reason,
          note: row.action.note,
          expiresAt: row.action.expiresAt,
          actorId: row.action.actorId,
          actorName: row.action.actorId ? (staffName.get(row.action.actorId) ?? null) : null,
          reportId: row.action.reportId,
          banEntries: row.action._count.banEntries,
          createdAt: row.action.createdAt,
        },
        reports: reportsOf.get(row.userId) ?? [],
        note: row.note,
        decidedBy: row.decidedById,
        decidedAt: row.decidedAt,
        createdAt: row.createdAt,
      };
    });
  }

  private load(id: string) {
    return this.prisma.banAppeal.findUniqueOrThrow({
      where: { id },
      include: { action: { include: { _count: { select: { banEntries: true } } } } },
    });
  }

  // ---- decision ------------------------------------------------------------

  /** MOD-85..88. The caller has checked `report:resolve` (and `user:restore` for an overturn). */
  async decide(
    actorId: string,
    input: AdminDecideBanAppealInput,
    meta: ClientMeta,
  ): Promise<AppealQueueItem> {
    const note = input.note.trim();
    if (note.length < MODERATION_RULES.noteMin) throw new ModerationError(ModerationErrorCode.NOTE_REQUIRED);
    const appeal = await this.prisma.banAppeal.findUnique({
      where: { id: input.appealId },
      include: { action: true },
    });
    if (!appeal) throw new ModerationError(ModerationErrorCode.NOT_FOUND);
    if (appeal.status !== AppealStatus.PENDING)
      throw new ModerationError(ModerationErrorCode.ALREADY_RESOLVED);

    const status = input.decision === AppealDecision.OVERTURN ? AppealStatus.OVERTURNED : AppealStatus.UPHELD;
    const close = (tx: Tx) => this.close(tx, appeal, status, actorId, note, meta);

    if (input.decision === AppealDecision.OVERTURN && (await this.needsRestore(appeal))) {
      // MOD-86: the restore and the appeal commit together (MOD-17).
      const restore: AdminModerateUserInput = {
        userId: appeal.userId,
        type: ModerationActionType.RESTORE,
        reason: APPEAL_OVERTURNED_REASON,
        note,
      };
      await this.actions.act(actorId, restore, meta, (tx) => close(tx));
    } else {
      await this.prisma.$transaction((tx) => close(tx));
    }

    await this.notify(appeal, status);
    this.logger.log(`appeal_decided id=${appeal.id} user=${appeal.userId} ${status} actor=${actorId}`);
    const [item] = await this.toItems([await this.load(appeal.id)]);
    return item!;
  }

  /** A restore is due while the sanction still applies, or while the ban's list entries remain. */
  private async needsRestore(appeal: BanAppealRow): Promise<boolean> {
    if (await this.stillApplies(appeal.userId, appeal.sanctionType as ModerationActionType)) return true;
    if (appeal.sanctionType !== ModerationActionType.BAN) return false;
    return (await this.prisma.banEntry.count({ where: { actionId: appeal.actionId } })) > 0;
  }

  private async close(
    tx: Tx,
    appeal: BanAppealRow,
    status: AppealStatus,
    actorId: string,
    note: string,
    meta: ClientMeta,
  ) {
    const updated = await tx.banAppeal.updateMany({
      where: { id: appeal.id, status: AppealStatus.PENDING },
      data: { status, note, decidedById: actorId, decidedAt: new Date() },
    });
    // Another moderator decided it first: roll back (and the restore with it).
    if (!updated.count) throw new ModerationError(ModerationErrorCode.ALREADY_RESOLVED);
    await this.audit.record(
      {
        actorId,
        action:
          status === AppealStatus.OVERTURNED
            ? AdminAuditAction.APPEAL_OVERTURN
            : AdminAuditAction.APPEAL_UPHOLD,
        entityType: AdminAuditEntity.APPEAL,
        entityId: appeal.id,
        before: { status: AppealStatus.PENDING },
        after: {
          status,
          note,
          userId: appeal.userId,
          actionId: appeal.actionId,
          sanctionType: appeal.sanctionType,
        },
        actorIp: meta.ip,
        userAgent: meta.userAgent,
      },
      tx,
    );
  }

  /** MOD-88: generic outcome mail; phone-only members have no address and see it on the next sign-in. */
  private async notify(appeal: BanAppealRow, status: AppealStatus): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { id: appeal.userId },
      select: { email: true, locale: true },
    });
    if (!user || isPhoneUserEmail(user.email) || !user.email.includes('@') || user.email.endsWith('.invalid'))
      return;
    const base = this.config.getOrThrow<string>('publicWebUrl');
    const overturned = status === AppealStatus.OVERTURNED;
    const locale = (appeal.locale || user.locale) === Locale.VI ? 'vi' : 'en';
    const prefix = locale === 'vi' ? '/vi' : '';
    await this.email
      .send('appeal-decided', user.email, {
        outcome: overturned ? 'overturned' : 'upheld',
        sanction: appeal.sanctionType === ModerationActionType.BAN ? 'ban' : 'suspension',
        linkUrl: overturned ? `${base}/sign-in` : `${base}${prefix}/community-guidelines`,
        locale,
      })
      .catch((error: Error) => this.logger.warn(`appeal_mail_failed id=${appeal.id}: ${error.message}`));
  }
}

function toBanAppeal(row: BanAppealRow): BanAppeal {
  return {
    id: row.id,
    status: row.status as AppealStatus,
    sanctionType: row.sanctionType as ModerationActionType,
    createdAt: row.createdAt,
  };
}
