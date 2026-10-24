import { Injectable } from '@nestjs/common';
import { MemberStatus, CampaignSegment } from '@repo/core';
import { Prisma } from '@core/prisma/generated';
import { PrismaService } from '@core/prisma/prisma.service';
import { MARKETING_LIMITS } from './marketing.constants';
import { ELIGIBLE_STATUSES } from './campaigns.util';

/**
 * The audience of a campaign segment (MKT-8, MKT-9): the eligibility filter as SQL over `users u`,
 * used for the admin's audience count and by the dispatch.
 */
@Injectable()
export class CampaignAudienceService {
  constructor(private readonly prisma: PrismaService) {}

  /** MKT-8: the eligible audience of a segment right now, before the frequency cap. */
  async audienceSize(segment: CampaignSegment): Promise<number> {
    const rows = await this.prisma.$queryRaw<{ count: bigint }[]>`
      SELECT count(*)::bigint AS count FROM users u WHERE ${this.audienceWhere(segment)}`;
    return Number(rows[0]?.count ?? 0);
  }

  /** MKT-9 + MKT-8 as SQL over `users u`. Timestamps without zone hold UTC wall time. */
  audienceWhere(segment: CampaignSegment): Prisma.Sql {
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
}
