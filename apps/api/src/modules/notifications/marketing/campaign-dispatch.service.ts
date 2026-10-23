import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, Logger } from '@nestjs/common';
import { Queue } from 'bullmq';
import { Locale, CampaignSegment, CampaignStatus } from '@repo/core';
import { Prisma } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import { jobId } from '@queue/core';
import {
  type DispatchCampaignJob,
  MARKETING_JOBS,
  MARKETING_QUEUE,
  type MarketingJob,
  type MarketingSendJob,
} from '../jobs/marketing.jobs';
import { CampaignDeliveryStatus, MARKETING_LIMITS } from './marketing.constants';
import { CampaignAudienceService } from './campaign-audience.service';
import { CampaignDeliveryService } from './campaign-delivery.service';
import { CampaignReaderService } from './campaign-reader.service';

interface Recipient {
  id: string;
  locale: string;
}

/** The delayed campaign dispatch (MKT-12): one delivery per eligible member, then one send job each. */
@Injectable()
export class CampaignDispatchService {
  // Logs keep the context of the service this was split from.
  private readonly logger = new Logger('CampaignsService');

  constructor(
    private readonly prisma: PrismaService,
    @InjectQueue(MARKETING_QUEUE) private readonly queue: Queue<MarketingJob>,
    private readonly reader: CampaignReaderService,
    private readonly audience: CampaignAudienceService,
    private readonly delivery: CampaignDeliveryService,
  ) {}

  /** MKT-12: one delivery row per eligible member (idempotent on retry), then one send job each. */
  async dispatch({ campaignId }: DispatchCampaignJob): Promise<void> {
    const started = await this.prisma.campaign.updateMany({
      where: { id: campaignId, status: { in: [CampaignStatus.SCHEDULED, CampaignStatus.SENDING] } },
      data: { status: CampaignStatus.SENDING, startedAt: new Date() },
    });
    if (started.count === 0) return;
    const campaign = await this.reader.find(campaignId);
    const segment = campaign.segment as CampaignSegment;

    let lastId: string | null = null;
    for (;;) {
      const batch: Recipient[] = await this.prisma.$queryRaw<Recipient[]>`
        SELECT u.id::text AS id, u.locale FROM users u
        WHERE ${this.audience.audienceWhere(segment)} ${lastId ? Prisma.sql`AND u.id > ${lastId}::uuid` : Prisma.empty}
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
          name: MARKETING_JOBS.send,
          data: { deliveryId: d.id } satisfies MarketingSendJob,
          opts: { jobId: jobId(MARKETING_JOBS.send, d.id) },
        })),
      );
      if (batch.length < MARKETING_LIMITS.dispatchBatch) break;
    }

    const recipientCount = await this.prisma.campaignDelivery.count({ where: { campaignId } });
    await this.prisma.campaign.update({ where: { id: campaignId }, data: { recipientCount } });
    await this.delivery.finishIfDone(campaignId);
    this.logger.log(`campaign_dispatched id=${campaignId} recipients=${recipientCount}`);
  }
}
