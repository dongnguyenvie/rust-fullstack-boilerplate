import { InjectQueue } from '@nestjs/bullmq';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Queue } from 'bullmq';
import { renderEmail } from '@repo/email';
import {
  MemberStatus,
  MarketingErrorCode,
  DAY_MS,
  Locale,
  CampaignSegment,
  CampaignStatus,
} from '@repo/core';
import { EMAIL_SERVICE, type IEmailService } from '@core/email/email.service.interface';
import { MAIL_SENDER, type MailSender } from '@core/email/mail-sender';
import { Prisma, type Campaign } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import {
  type DispatchCampaignJob,
  JOB_NAMES,
  jobId,
  type MarketingJob,
  type MarketingSendJob,
  QUEUE_NAMES,
} from '@queue/core';
import { AdminAuditService } from '@modules/admin/services/admin-audit.service';
import { AdminAuditAction, AdminAuditEntity } from '@modules/admin/admin-audit-vocabulary';
import type { ClientMeta } from '@modules/auth/services/session.service';
import { decodeCursor } from '@shared/pagination/cursor';
import { paginate } from '@shared/pagination/paginate';
import type { AdminCampaignsInput } from './dtos/admin-campaigns.input';
import type { AdminCreateCampaignInput } from './dtos/admin-create-campaign.input';
import type { AdminCampaign, CampaignStats } from './dtos/marketing.dto';
import { CampaignDeliveryStatus, MARKETING_LIMITS } from './marketing.constants';
import { MarketingError } from './marketing.errors';
import { MarketingConsentService } from './marketing-consent.service';
import { UnsubscribeTokenService } from './unsubscribe-token.service';

const ELIGIBLE_STATUSES = [
  MemberStatus.ONBOARDING,
  MemberStatus.ACTIVE,
  MemberStatus.PAUSED,
  MemberStatus.HIDDEN,
];

const isIdCursor = (value: { id?: string }): value is { id: string } => typeof value.id === 'string';

interface Recipient {
  id: string;
  locale: string;
}

/**
 * Marketing campaigns (MKT-7..13, MKT-19): admin CRUD with audit, preview and test send, the delayed
 * dispatch that creates one delivery per eligible member, and the per-member send with the
 * re-checks, the frequency cap and the List-Unsubscribe headers.
 */
@Injectable()
export class CampaignsService {
  private readonly logger = new Logger(CampaignsService.name);
  private readonly webBase: string;
  private readonly apiBase: string;
  private readonly from: string | undefined;

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AdminAuditService,
    private readonly consent: MarketingConsentService,
    private readonly tokens: UnsubscribeTokenService,
    @Inject(EMAIL_SERVICE) private readonly email: IEmailService,
    @Inject(MAIL_SENDER) private readonly sender: MailSender,
    @InjectQueue(QUEUE_NAMES.marketing) private readonly queue: Queue<MarketingJob>,
    config: ConfigService,
  ) {
    this.webBase = config.getOrThrow<string>('publicWebUrl');
    this.apiBase = config.getOrThrow<string>('publicApiUrl');
    this.from = config.get<string>('mail.marketingFrom');
  }

  // ---- admin -------------------------------------------------------------

  async list(input: AdminCampaignsInput) {
    const first = Math.min(input.first, MARKETING_LIMITS.maxPageSize);
    // uuid v7 ids sort by creation time, so the id is the keyset.
    const rows = await this.prisma.campaign.findMany({
      where: input.after ? { id: { lt: decodeCursor(input.after, isIdCursor).id } } : undefined,
      orderBy: { id: 'desc' },
      take: first + 1,
    });
    const { data: page, pageInfo } = paginate(rows, {
      first,
      after: input.after,
      cursorOf: (row) => ({ id: row.id }),
    });
    const stats = await this.statsFor(page.map((r) => r.id));
    return { data: page.map((row) => this.toDto(row, stats.get(row.id))), pageInfo };
  }

  async get(id: string): Promise<AdminCampaign> {
    const row = await this.find(id);
    const stats = await this.statsFor([id]);
    return this.toDto(row, stats.get(id));
  }

  async create(actorId: string, input: AdminCreateCampaignInput, meta: ClientMeta): Promise<AdminCampaign> {
    const row = await this.prisma.$transaction(async (tx) => {
      const created = await tx.campaign.create({ data: { ...this.contentOf(input), createdById: actorId } });
      await this.audit.record(
        {
          actorId,
          action: AdminAuditAction.CAMPAIGN_CREATE,
          entityType: AdminAuditEntity.CAMPAIGN,
          entityId: created.id,
          after: { name: created.name, segment: created.segment },
          actorIp: meta.ip,
          userAgent: meta.userAgent,
        },
        tx,
      );
      return created;
    });
    return this.toDto(row);
  }

  async update(
    actorId: string,
    id: string,
    input: AdminCreateCampaignInput,
    meta: ClientMeta,
  ): Promise<AdminCampaign> {
    const current = await this.find(id);
    if (current.status !== CampaignStatus.DRAFT)
      throw new MarketingError(MarketingErrorCode.CAMPAIGN_NOT_EDITABLE);
    const row = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.campaign.update({ where: { id }, data: this.contentOf(input) });
      await this.audit.record(
        {
          actorId,
          action: AdminAuditAction.CAMPAIGN_UPDATE,
          entityType: AdminAuditEntity.CAMPAIGN,
          entityId: id,
          before: { name: current.name, segment: current.segment },
          after: { name: updated.name, segment: updated.segment },
          actorIp: meta.ip,
          userAgent: meta.userAgent,
        },
        tx,
      );
      return updated;
    });
    return this.get(row.id);
  }

  async preview(id: string, locale: Locale) {
    const campaign = await this.find(id);
    const { subject, html } = await renderEmail('marketing-campaign', {
      ...this.propsOf(campaign, locale),
      firstName: null,
      unsubscribeUrl: this.unsubscribePageUrl(this.tokens.sign(`test-${id}`), locale),
    });
    return { subject, html };
  }

  /** MKT-13: to the admin's own address, `[TEST]` subject, inert unsubscribe link, no stats. */
  async testSend(actorId: string, id: string, locale: Locale, meta: ClientMeta): Promise<boolean> {
    const campaign = await this.find(id);
    const admin = await this.prisma.adminAccount.findUnique({
      where: { id: actorId },
      select: { email: true },
    });
    if (!admin?.email) throw new MarketingError(MarketingErrorCode.NO_TEST_RECIPIENT);
    const props = this.propsOf(campaign, locale);
    await this.email.send('marketing-campaign', admin.email, {
      ...props,
      subject: `[TEST] ${props.subject}`,
      firstName: null,
      unsubscribeUrl: this.unsubscribePageUrl(this.tokens.sign(`test-${id}`), locale),
    });
    await this.audit.record({
      actorId,
      action: AdminAuditAction.CAMPAIGN_TEST_SEND,
      entityType: AdminAuditEntity.CAMPAIGN,
      entityId: id,
      after: { locale },
      actorIp: meta.ip,
      userAgent: meta.userAgent,
    });
    return true;
  }

  async schedule(actorId: string, id: string, scheduledAt: Date, meta: ClientMeta): Promise<AdminCampaign> {
    const campaign = await this.find(id);
    if (campaign.status !== CampaignStatus.DRAFT)
      throw new MarketingError(MarketingErrorCode.CAMPAIGN_NOT_EDITABLE);
    const now = Date.now();
    const at = scheduledAt.getTime();
    // A minute of slack so "send now" from a slow form is not refused.
    if (Number.isNaN(at) || at < now - 60_000 || at > now + MARKETING_LIMITS.maxScheduleAheadDays * DAY_MS) {
      throw new MarketingError(MarketingErrorCode.INVALID_SCHEDULE);
    }
    const dispatchJobId = jobId(JOB_NAMES.marketing.dispatchCampaign, id, at);
    await this.queue.add(
      JOB_NAMES.marketing.dispatchCampaign,
      { campaignId: id } satisfies DispatchCampaignJob,
      {
        jobId: dispatchJobId,
        delay: Math.max(0, at - now),
      },
    );
    await this.prisma.$transaction(async (tx) => {
      await tx.campaign.update({
        where: { id },
        data: { status: CampaignStatus.SCHEDULED, scheduledAt: new Date(Math.max(at, now)), dispatchJobId },
      });
      await this.audit.record(
        {
          actorId,
          action: AdminAuditAction.CAMPAIGN_SCHEDULE,
          entityType: AdminAuditEntity.CAMPAIGN,
          entityId: id,
          before: { status: campaign.status },
          after: { status: CampaignStatus.SCHEDULED, scheduledAt: new Date(at).toISOString() },
          actorIp: meta.ip,
          userAgent: meta.userAgent,
        },
        tx,
      );
    });
    return this.get(id);
  }

  /** MKT-11: a scheduled campaign goes back to draft; a draft is cancelled for good. */
  async cancel(actorId: string, id: string, meta: ClientMeta): Promise<AdminCampaign> {
    const campaign = await this.find(id);
    let next: CampaignStatus;
    if (campaign.status === CampaignStatus.SCHEDULED) next = CampaignStatus.DRAFT;
    else if (campaign.status === CampaignStatus.DRAFT) next = CampaignStatus.CANCELLED;
    else throw new MarketingError(MarketingErrorCode.CAMPAIGN_NOT_EDITABLE);

    if (campaign.dispatchJobId) {
      // The dispatch re-checks the status, so a job that cannot be removed does nothing anyway.
      await this.queue
        .getJob(campaign.dispatchJobId)
        .then((job) => job?.remove())
        .catch((error: Error) => this.logger.warn(`campaign_job_remove_failed id=${id}: ${error.message}`));
    }
    const updated = await this.prisma.campaign.updateMany({
      where: { id, status: campaign.status },
      data: {
        status: next,
        dispatchJobId: null,
        ...(next === CampaignStatus.DRAFT && { scheduledAt: null }),
      },
    });
    if (updated.count === 0) throw new MarketingError(MarketingErrorCode.CAMPAIGN_NOT_EDITABLE);
    await this.audit.record({
      actorId,
      action: AdminAuditAction.CAMPAIGN_CANCEL,
      entityType: AdminAuditEntity.CAMPAIGN,
      entityId: id,
      before: { status: campaign.status },
      after: { status: next },
      actorIp: meta.ip,
      userAgent: meta.userAgent,
    });
    return this.get(id);
  }

  /** MKT-8: the eligible audience of a segment right now, before the frequency cap. */
  async audienceSize(segment: CampaignSegment): Promise<number> {
    const rows = await this.prisma.$queryRaw<{ count: bigint }[]>`
      SELECT count(*)::bigint AS count FROM users u WHERE ${this.audienceWhere(segment)}`;
    return Number(rows[0]?.count ?? 0);
  }

  // ---- worker ------------------------------------------------------------

  /** MKT-12: one delivery row per eligible member (idempotent on retry), then one send job each. */
  async dispatch({ campaignId }: DispatchCampaignJob): Promise<void> {
    const started = await this.prisma.campaign.updateMany({
      where: { id: campaignId, status: { in: [CampaignStatus.SCHEDULED, CampaignStatus.SENDING] } },
      data: { status: CampaignStatus.SENDING, startedAt: new Date() },
    });
    if (started.count === 0) return;
    const campaign = await this.find(campaignId);
    const segment = campaign.segment as CampaignSegment;

    let lastId: string | null = null;
    for (;;) {
      const batch: Recipient[] = await this.prisma.$queryRaw<Recipient[]>`
        SELECT u.id::text AS id, u.locale FROM users u
        WHERE ${this.audienceWhere(segment)} ${lastId ? Prisma.sql`AND u.id > ${lastId}::uuid` : Prisma.empty}
        ORDER BY u.id LIMIT ${MARKETING_LIMITS.dispatchBatch}`;
      if (batch.length === 0) break;
      lastId = batch[batch.length - 1]!.id;

      await this.prisma.campaignDelivery.createMany({
        data: batch.map((r) => ({ campaignId, userId: r.id, locale: r.locale === Locale.VI ? 'vi' : 'en' })),
        skipDuplicates: true,
      });
      const queued = await this.prisma.campaignDelivery.findMany({
        where: { campaignId, userId: { in: batch.map((r) => r.id) }, status: CampaignDeliveryStatus.QUEUED },
        select: { id: true },
      });
      await this.queue.addBulk(
        queued.map((d) => ({
          name: JOB_NAMES.marketing.send,
          data: { deliveryId: d.id } satisfies MarketingSendJob,
          opts: { jobId: jobId(JOB_NAMES.marketing.send, d.id) },
        })),
      );
      if (batch.length < MARKETING_LIMITS.dispatchBatch) break;
    }

    const recipientCount = await this.prisma.campaignDelivery.count({ where: { campaignId } });
    await this.prisma.campaign.update({ where: { id: campaignId }, data: { recipientCount } });
    await this.finishIfDone(campaignId);
    this.logger.log(`campaign_dispatched id=${campaignId} recipients=${recipientCount}`);
  }

  /**
   * One marketing email (MKT-9, MKT-10, MKT-14). Throws on a transport failure so the queue retries;
   * the last attempt marks the delivery FAILED.
   */
  async send({ deliveryId }: MarketingSendJob, lastAttempt: boolean): Promise<void> {
    const delivery = await this.prisma.campaignDelivery.findUnique({
      where: { id: deliveryId },
      include: { campaign: true },
    });
    if (!delivery || delivery.status !== CampaignDeliveryStatus.QUEUED) return;

    const user = await this.prisma.user.findUnique({
      where: { id: delivery.userId },
      select: {
        email: true,
        firstName: true,
        locale: true,
        status: true,
        deletedAt: true,
        isActive: true,
        isDemo: true,
      },
    });
    const consent = await this.consent.state(delivery.userId);
    const eligible =
      !!user &&
      consent.optIn &&
      user.isActive &&
      !user.isDemo &&
      !user.deletedAt &&
      ELIGIBLE_STATUSES.includes(user.status as MemberStatus) &&
      !user.email.endsWith('.invalid') &&
      !(await this.consent.isSuppressed(user.email));
    const capped = eligible && (await this.overCap(delivery.userId, deliveryId));
    if (!user || !eligible || capped) {
      await this.mark(deliveryId, CampaignDeliveryStatus.SKIPPED);
      await this.finishIfDone(delivery.campaignId);
      return;
    }

    const locale = user.locale === Locale.VI ? Locale.VI : Locale.EN;
    const token = this.tokens.sign(delivery.userId);
    const mail = await renderEmail('marketing-campaign', {
      ...this.propsOf(delivery.campaign, locale),
      firstName: user.firstName,
      unsubscribeUrl: this.unsubscribePageUrl(token, locale),
    });
    try {
      const { messageId } = await this.sender.send({
        to: user.email,
        ...mail,
        from: this.from,
        headers: {
          'List-Unsubscribe': `<${this.apiBase}/api/email/unsubscribe?token=${encodeURIComponent(token)}>`,
          'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
        },
      });
      await this.prisma.campaignDelivery.update({
        where: { id: deliveryId },
        data: { status: CampaignDeliveryStatus.SENT, sentAt: new Date(), messageId, locale },
      });
    } catch (error) {
      if (!lastAttempt) throw error;
      await this.mark(deliveryId, CampaignDeliveryStatus.FAILED);
      this.logger.warn(`campaign_send_failed deliveryId=${deliveryId}: ${(error as Error).message}`);
    }
    await this.finishIfDone(delivery.campaignId);
  }

  // ---- helpers -----------------------------------------------------------

  /** MKT-9 + MKT-8 as SQL over `users u`. Timestamps without zone hold UTC wall time. */
  private audienceWhere(segment: CampaignSegment): Prisma.Sql {
    const nowUtc = Prisma.sql`(now() AT TIME ZONE 'UTC')`;
    const base = Prisma.sql`
      u.deleted_at IS NULL AND u.is_active AND NOT u.is_demo
      AND u.status IN (${Prisma.join(ELIGIBLE_STATUSES)})
      AND u.email NOT LIKE '%.invalid'
      AND EXISTS (SELECT 1 FROM marketing_consents mc WHERE mc.user_id = u.id AND mc.opt_in)
      AND NOT EXISTS (
        SELECT 1 FROM email_suppressions s WHERE s.email_hash = encode(sha256(convert_to(lower(btrim(u.email)), 'UTF8')), 'hex')
      )`;
    switch (segment) {
      case CampaignSegment.INACTIVE_14_DAYS:
      case CampaignSegment.INACTIVE_30_DAYS: {
        const days = segment === CampaignSegment.INACTIVE_14_DAYS ? 14 : 30;
        return Prisma.sql`${base}
          AND u.status <> ${MemberStatus.ONBOARDING} AND u.onboarding_completed_at IS NOT NULL
          AND COALESCE(u.last_active_at, u.onboarding_completed_at) < ${nowUtc} - make_interval(days => ${days}::int)`;
      }
      case CampaignSegment.NO_PHOTOS:
        return Prisma.sql`${base}
          AND u.status = ${MemberStatus.ONBOARDING}
          AND u.created_at < ${nowUtc} - make_interval(hours => ${MARKETING_LIMITS.noPhotosAfterHours}::int)
          AND (SELECT count(*) FROM photos p WHERE p.user_id = u.id AND p.deleted_at IS NULL) < ${MARKETING_LIMITS.minPhotos}`;
      default:
        return base;
    }
  }

  private async overCap(userId: string, deliveryId: string): Promise<boolean> {
    const since = new Date(Date.now() - MARKETING_LIMITS.frequencyCapDays * DAY_MS);
    const recent = await this.prisma.campaignDelivery.findFirst({
      where: { userId, status: CampaignDeliveryStatus.SENT, sentAt: { gte: since }, NOT: { id: deliveryId } },
      select: { id: true },
    });
    return !!recent;
  }

  private async mark(id: string, status: CampaignDeliveryStatus): Promise<void> {
    await this.prisma.campaignDelivery.updateMany({
      where: { id, status: CampaignDeliveryStatus.QUEUED },
      data: { status },
    });
  }

  private async finishIfDone(campaignId: string): Promise<void> {
    const queued = await this.prisma.campaignDelivery.count({
      where: { campaignId, status: CampaignDeliveryStatus.QUEUED },
    });
    if (queued > 0) return;
    await this.prisma.campaign.updateMany({
      where: { id: campaignId, status: CampaignStatus.SENDING },
      data: { status: CampaignStatus.SENT, finishedAt: new Date() },
    });
  }

  private unsubscribePageUrl(token: string, locale: Locale): string {
    const prefix = locale === Locale.VI ? '/vi' : '';
    return `${this.webBase}${prefix}/unsubscribe?token=${encodeURIComponent(token)}`;
  }

  private propsOf(campaign: Campaign, locale: Locale) {
    const vi = locale === Locale.VI;
    return {
      subject: vi ? campaign.subjectVi : campaign.subjectEn,
      preview:
        (vi ? campaign.previewVi : campaign.previewEn) || (vi ? campaign.subjectVi : campaign.subjectEn),
      body: vi ? campaign.bodyVi : campaign.bodyEn,
      ctaLabel: vi ? campaign.ctaLabelVi : campaign.ctaLabelEn,
      ctaUrl: campaign.ctaUrl,
      locale: vi ? ('vi' as const) : ('en' as const),
    };
  }

  private contentOf(input: AdminCreateCampaignInput) {
    const blank = (v?: string | null) => (v?.trim() ? v.trim() : null);
    return {
      name: input.name.trim(),
      segment: input.segment,
      subjectEn: input.subjectEn.trim(),
      subjectVi: input.subjectVi.trim(),
      previewEn: input.previewEn?.trim() ?? '',
      previewVi: input.previewVi?.trim() ?? '',
      bodyEn: input.bodyEn.trim(),
      bodyVi: input.bodyVi.trim(),
      ctaLabelEn: blank(input.ctaLabelEn),
      ctaLabelVi: blank(input.ctaLabelVi),
      ctaUrl: blank(input.ctaUrl),
    };
  }

  private async find(id: string): Promise<Campaign> {
    const row = await this.prisma.campaign.findUnique({ where: { id } });
    if (!row) throw new MarketingError(MarketingErrorCode.CAMPAIGN_NOT_FOUND);
    return row;
  }

  private async statsFor(ids: string[]): Promise<Map<string, CampaignStats>> {
    const map = new Map<string, CampaignStats>();
    if (ids.length === 0) return map;
    const [byStatus, opened] = await Promise.all([
      this.prisma.campaignDelivery.groupBy({
        by: ['campaignId', 'status'],
        where: { campaignId: { in: ids } },
        _count: true,
      }),
      this.prisma.campaignDelivery.groupBy({
        by: ['campaignId'],
        where: { campaignId: { in: ids }, openedAt: { not: null } },
        _count: true,
      }),
    ]);
    for (const id of ids) map.set(id, emptyStats());
    for (const row of byStatus) {
      const stats = map.get(row.campaignId)!;
      stats.recipients += row._count;
      if (row.status === CampaignDeliveryStatus.QUEUED) stats.queued += row._count;
      if (row.status === CampaignDeliveryStatus.SENT) stats.sent += row._count;
      if (row.status === CampaignDeliveryStatus.SKIPPED) stats.skipped += row._count;
      if (row.status === CampaignDeliveryStatus.FAILED) stats.failed += row._count;
    }
    for (const row of opened) map.get(row.campaignId)!.opened = row._count;
    return map;
  }

  private toDto(row: Campaign, stats?: CampaignStats): AdminCampaign {
    const { dispatchJobId: _job, createdById: _by, recipientCount: _count, ...rest } = row;
    return {
      ...rest,
      segment: row.segment as CampaignSegment,
      status: row.status as CampaignStatus,
      stats: stats ?? emptyStats(),
    };
  }
}

function emptyStats(): CampaignStats {
  return { recipients: 0, queued: 0, sent: 0, skipped: 0, failed: 0, opened: 0 };
}
