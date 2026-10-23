import { Inject, Injectable } from '@nestjs/common';
import { renderEmail } from '@repo/email';
import { MarketingErrorCode, Locale } from '@repo/core';
import { EMAIL_SERVICE, type IEmailService } from '@core/email/email.service.interface';
import { PrismaService } from '@core/prisma/prisma.service';
import { AdminAuditService } from '@core/audit/admin-audit.service';
import { AdminAuditAction, AdminAuditEntity } from '@core/audit/admin-audit-vocabulary';
import type { ClientMeta } from '@core/auth/session.service';
import { MarketingError } from './marketing.errors';
import { UnsubscribeTokenService } from './unsubscribe-token.service';
import { CampaignContentService } from './campaign-content.service';
import { CampaignReaderService } from './campaign-reader.service';

/** The admin's look at a campaign before it goes out (MKT-13): the rendered preview and the test send. */
@Injectable()
export class CampaignPreviewService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AdminAuditService,
    private readonly tokens: UnsubscribeTokenService,
    @Inject(EMAIL_SERVICE) private readonly email: IEmailService,
    private readonly reader: CampaignReaderService,
    private readonly content: CampaignContentService,
  ) {}

  async preview(id: string, locale: Locale) {
    const campaign = await this.reader.find(id);
    const { subject, html } = await renderEmail('marketing-campaign', {
      ...this.content.propsOf(campaign, locale),
      firstName: null,
      unsubscribeUrl: this.content.unsubscribePageUrl(this.tokens.sign(`test-${id}`), locale),
    });
    return { subject, html };
  }

  /** MKT-13: to the admin's own address, `[TEST]` subject, inert unsubscribe link, no stats. */
  async testSend(actorId: string, id: string, locale: Locale, meta: ClientMeta): Promise<boolean> {
    const campaign = await this.reader.find(id);
    const admin = await this.prisma.adminAccount.findUnique({
      where: { id: actorId },
      select: { email: true },
    });
    if (!admin?.email) throw new MarketingError(MarketingErrorCode.NO_TEST_RECIPIENT);
    const props = this.content.propsOf(campaign, locale);
    await this.email.send('marketing-campaign', admin.email, {
      ...props,
      subject: `[TEST] ${props.subject}`,
      firstName: null,
      unsubscribeUrl: this.content.unsubscribePageUrl(this.tokens.sign(`test-${id}`), locale),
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
}
