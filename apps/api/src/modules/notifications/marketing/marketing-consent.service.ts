import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { MarketingErrorCode } from '@repo/core';
import { PrismaService } from '@core/prisma/prisma.service';
import type { ClientMeta } from '@modules/auth/services/session.service';
import { USER_EVENTS, type UserLifecycleEvent } from '@modules/users/users.constants';
import { MarketingConsentSource } from './marketing.constants';
import { MarketingError } from './marketing.errors';
import { UnsubscribeTokenService, emailHash } from './unsubscribe-token.service';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface MarketingConsentState {
  optIn: boolean;
  changedAt: Date | null;
  source: MarketingConsentSource | null;
}

/** Provider event (MKT-17), already mapped to our shape. */
export interface EmailProviderEvent {
  type: 'bounce' | 'complaint' | 'open';
  email?: string | null;
  messageId?: string | null;
}

/**
 * Marketing consent (MKT-1..6), unsubscribe (MKT-14..16) and provider events (MKT-18).
 * The current state is `marketing_consents`; every change appends to `marketing_consent_events`.
 */
@Injectable()
export class MarketingConsentService {
  private readonly logger = new Logger(MarketingConsentService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly tokens: UnsubscribeTokenService,
  ) {}

  async state(userId: string): Promise<MarketingConsentState> {
    const row = await this.prisma.marketingConsent.findUnique({ where: { userId } });
    return row
      ? { optIn: row.optIn, changedAt: row.changedAt, source: row.source as MarketingConsentSource }
      : { optIn: false, changedAt: null, source: null };
  }

  /** MKT-3: no-op when the state already matches, so repeated unsubscribes add no history. */
  async set(
    userId: string,
    optIn: boolean,
    source: MarketingConsentSource,
    meta?: ClientMeta | null,
  ): Promise<MarketingConsentState> {
    const current = await this.prisma.marketingConsent.findUnique({ where: { userId } });
    if (current && current.optIn === optIn) return this.state(userId);
    if (!current && !optIn) return this.state(userId);
    const now = new Date();
    await this.prisma.$transaction([
      this.prisma.marketingConsent.upsert({
        where: { userId },
        create: { userId, optIn, source, changedAt: now },
        update: { optIn, source, changedAt: now },
      }),
      this.prisma.marketingConsentEvent.create({
        data: { userId, optIn, source, ip: meta?.ip ?? null, userAgent: meta?.userAgent ?? null, createdAt: now },
      }),
    ]);
    return this.state(userId);
  }

  /** MKT-14..16: signed token, no session. A test-send token (no member) is accepted and changes nothing. */
  async unsubscribe(token: string, source: MarketingConsentSource, meta?: ClientMeta | null): Promise<boolean> {
    const userId = this.tokens.verify(token);
    if (!userId) throw new MarketingError(MarketingErrorCode.INVALID_UNSUBSCRIBE_TOKEN);
    if (!UUID.test(userId)) return true;
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { id: true } });
    if (user) await this.set(userId, false, source, meta);
    return true;
  }

  async isSuppressed(email: string): Promise<boolean> {
    const row = await this.prisma.emailSuppression.findUnique({ where: { emailHash: emailHash(email) } });
    return !!row;
  }

  /** MKT-18: bounce / complaint suppress the address and opt its member out; open marks the delivery. */
  async handleProviderEvent(event: EmailProviderEvent): Promise<void> {
    if (event.type === 'open') {
      if (!event.messageId) return;
      await this.prisma.campaignDelivery.updateMany({
        where: { messageId: event.messageId, openedAt: null },
        data: { openedAt: new Date() },
      });
      return;
    }

    let email = event.email?.trim().toLowerCase() || null;
    if (!email && event.messageId) {
      const delivery = await this.prisma.campaignDelivery.findFirst({
        where: { messageId: event.messageId },
        select: { userId: true },
      });
      if (delivery) {
        const user = await this.prisma.user.findUnique({ where: { id: delivery.userId }, select: { email: true } });
        email = user?.email.toLowerCase() ?? null;
      }
    }
    if (!email) return;

    const reason = event.type === 'bounce' ? MarketingConsentSource.BOUNCE : MarketingConsentSource.COMPLAINT;
    await this.prisma.emailSuppression.upsert({
      where: { emailHash: emailHash(email) },
      create: { emailHash: emailHash(email), reason },
      update: {},
    });
    const user = await this.prisma.user.findFirst({
      where: { email: { equals: email, mode: 'insensitive' } },
      select: { id: true },
    });
    if (user) await this.set(user.id, false, reason);
    this.logger.log(`email_suppressed reason=${reason}${user ? ` userId=${user.id}` : ''}`);
  }

  /** MKT-6: the purge drops consent and deliveries; suppression rows (hashes) stay. */
  @OnEvent(USER_EVENTS.purged)
  async onUserPurged({ userId }: UserLifecycleEvent): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.marketingConsent.deleteMany({ where: { userId } }),
      this.prisma.marketingConsentEvent.deleteMany({ where: { userId } }),
      this.prisma.campaignDelivery.deleteMany({ where: { userId } }),
    ]);
  }
}
