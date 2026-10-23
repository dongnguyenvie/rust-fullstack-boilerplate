import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { renderEmail } from '@repo/email';
import { MemberStatus, DAY_MS, Locale, CampaignStatus } from '@repo/core';
import { MAIL_SENDER, type MailSender } from '@core/email/mail-sender';
import { PrismaService } from '@core/prisma/prisma.service';
import type { MarketingSendJob } from '../jobs/marketing.jobs';
import { CampaignDeliveryStatus, MARKETING_LIMITS } from './marketing.constants';
import { MarketingConsentService } from './marketing-consent.service';
import { UnsubscribeTokenService } from './unsubscribe-token.service';
import { CampaignContentService } from './campaign-content.service';
import { ELIGIBLE_STATUSES } from './campaigns.util';

/**
 * One marketing email per delivery (MKT-9, MKT-10, MKT-14): the re-checks at send time, the
 * frequency cap, the List-Unsubscribe headers, and the campaign finishing once nothing is queued.
 */
@Injectable()
export class CampaignDeliveryService {
  // Logs keep the context of the service this was split from.
  private readonly logger = new Logger('CampaignsService');
  private readonly apiBase: string;
  private readonly from: string | undefined;

  constructor(
    private readonly prisma: PrismaService,
    private readonly consent: MarketingConsentService,
    private readonly tokens: UnsubscribeTokenService,
    @Inject(MAIL_SENDER) private readonly sender: MailSender,
    private readonly content: CampaignContentService,
    config: ConfigService,
  ) {
    this.apiBase = config.getOrThrow<string>('publicApiUrl');
    this.from = config.get<string>('mail.marketingFrom');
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
      ...this.content.propsOf(delivery.campaign, locale),
      firstName: user.firstName,
      unsubscribeUrl: this.content.unsubscribePageUrl(token, locale),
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

  async finishIfDone(campaignId: string): Promise<void> {
    const queued = await this.prisma.campaignDelivery.count({
      where: { campaignId, status: CampaignDeliveryStatus.QUEUED },
    });
    if (queued > 0) return;
    await this.prisma.campaign.updateMany({
      where: { id: campaignId, status: CampaignStatus.SENDING },
      data: { status: CampaignStatus.SENT, finishedAt: new Date() },
    });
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
}
