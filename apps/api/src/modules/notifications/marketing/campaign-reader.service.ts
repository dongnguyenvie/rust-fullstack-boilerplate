import { Injectable } from '@nestjs/common';
import { MarketingErrorCode } from '@repo/core';
import type { Campaign } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import { decodeCursor } from '@shared/pagination/cursor';
import { paginate } from '@shared/pagination/paginate';
import type { AdminCampaignsInput } from './dtos/admin-campaigns.input';
import type { AdminCampaign, CampaignStats } from './dtos/marketing.dto';
import { CampaignDeliveryStatus, MARKETING_LIMITS } from './marketing.constants';
import { MarketingError } from './marketing.errors';
import { emptyStats, toDto } from './campaigns.util';

const isIdCursor = (value: { id?: string }): value is { id: string } => typeof value.id === 'string';

/**
 * Reads campaigns for the admin console (ADM-34, MKT-18): the keyset page, one campaign with its
 * delivery stats, and the lookup the other campaign services start from.
 */
@Injectable()
export class CampaignReaderService {
  constructor(private readonly prisma: PrismaService) {}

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
    return { data: page.map((row) => toDto(row, stats.get(row.id))), pageInfo };
  }

  async get(id: string): Promise<AdminCampaign> {
    const row = await this.find(id);
    const stats = await this.statsFor([id]);
    return toDto(row, stats.get(id));
  }

  async find(id: string): Promise<Campaign> {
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
}
