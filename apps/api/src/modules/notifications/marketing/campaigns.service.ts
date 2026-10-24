import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, Logger } from '@nestjs/common';
import { Queue } from 'bullmq';
import { MarketingErrorCode, DAY_MS, CampaignStatus } from '@repo/core';
import { PrismaService } from '@core/prisma/prisma.service';
import { jobId } from '@queue/core';
import {
  type DispatchCampaignJob,
  MARKETING_JOBS,
  MARKETING_QUEUE,
  type MarketingJob,
} from '../jobs/marketing.jobs';
import { AdminAuditService } from '@core/audit/admin-audit.service';
import { AdminAuditAction, AdminAuditEntity } from '@core/audit/admin-audit-vocabulary';
import type { ClientMeta } from '@core/auth/session.service';
import type { AdminCreateCampaignInput } from './dtos/admin-create-campaign.input';
import type { AdminCampaign } from './dtos/marketing.dto';
import { MARKETING_LIMITS } from './marketing.constants';
import { MarketingError } from './marketing.errors';
import { CampaignReaderService } from './campaign-reader.service';
import { toDto } from './campaigns.util';

/**
 * Marketing campaigns (MKT-7..13, MKT-19): the admin lifecycle with audit, create, edit while draft,
 * schedule the delayed dispatch and cancel. The reads are `CampaignReaderService`, the audience
 * `CampaignAudienceService`, preview and test send `CampaignPreviewService`, the dispatch
 * `CampaignDispatchService` and the per-member send `CampaignDeliveryService`.
 */
@Injectable()
export class CampaignsService {
  private readonly logger = new Logger(CampaignsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AdminAuditService,
    @InjectQueue(MARKETING_QUEUE) private readonly queue: Queue<MarketingJob>,
    private readonly reader: CampaignReaderService,
  ) {}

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
    return toDto(row);
  }

  async update(
    actorId: string,
    id: string,
    input: AdminCreateCampaignInput,
    meta: ClientMeta,
  ): Promise<AdminCampaign> {
    const current = await this.reader.find(id);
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
    return this.reader.get(row.id);
  }

  async schedule(actorId: string, id: string, scheduledAt: Date, meta: ClientMeta): Promise<AdminCampaign> {
    const campaign = await this.reader.find(id);
    if (campaign.status !== CampaignStatus.DRAFT)
      throw new MarketingError(MarketingErrorCode.CAMPAIGN_NOT_EDITABLE);
    const now = Date.now();
    const at = scheduledAt.getTime();
    // A minute of slack so "send now" from a slow form is not refused.
    if (Number.isNaN(at) || at < now - 60_000 || at > now + MARKETING_LIMITS.maxScheduleAheadDays * DAY_MS) {
      throw new MarketingError(MarketingErrorCode.INVALID_SCHEDULE);
    }
    const dispatchJobId = jobId(MARKETING_JOBS.dispatchCampaign, id, at);
    await this.queue.add(MARKETING_JOBS.dispatchCampaign, { campaignId: id } satisfies DispatchCampaignJob, {
      jobId: dispatchJobId,
      delay: Math.max(0, at - now),
    });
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
    return this.reader.get(id);
  }

  /** MKT-11: a scheduled campaign goes back to draft; a draft is cancelled for good. */
  async cancel(actorId: string, id: string, meta: ClientMeta): Promise<AdminCampaign> {
    const campaign = await this.reader.find(id);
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
    return this.reader.get(id);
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
}
