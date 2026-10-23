import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Locale } from '@repo/core';
import type { Campaign } from '@core/prisma/generated';

/**
 * What a campaign email says in one locale (MKT-7, MKT-10): the template props and the localized
 * unsubscribe page link, shared by the preview, the test send and the per-member send.
 */
@Injectable()
export class CampaignContentService {
  private readonly webBase: string;

  constructor(config: ConfigService) {
    this.webBase = config.getOrThrow<string>('publicWebUrl');
  }

  unsubscribePageUrl(token: string, locale: Locale): string {
    const prefix = locale === Locale.VI ? '/vi' : '';
    return `${this.webBase}${prefix}/unsubscribe?token=${encodeURIComponent(token)}`;
  }

  propsOf(campaign: Campaign, locale: Locale) {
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
}
